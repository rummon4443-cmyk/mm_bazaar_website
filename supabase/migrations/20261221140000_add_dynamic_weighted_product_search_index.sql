alter table public.products
  add column if not exists search_vector tsvector;

create or replace function public.mmb_refresh_product_search_vector()
returns trigger
language plpgsql
set search_path = public, extensions, pg_temp
as $$
declare
  v_category_name text;
begin
  select c.name into v_category_name
  from public.categories c
  where c.id = new.category_id;

  if nullif(btrim(coalesce(new.search_keywords, '')), '') is null then
    new.search_keywords := concat_ws(' ',
      new.title, new.brand, v_category_name, new.supplier_category_raw,
      new.category_image_label, new.category_text_label, new.description,
      array_to_string(array(select jsonb_array_elements_text(
        case when jsonb_typeof(new.sizes) = 'array' then new.sizes else '[]'::jsonb end
      )), ' '),
      array_to_string(array(select jsonb_array_elements_text(
        case when jsonb_typeof(new.colors) = 'array' then new.colors else '[]'::jsonb end
      )), ' ')
    );
  end if;

  new.search_vector :=
      setweight(to_tsvector('simple', public.mmb_normalize_search(coalesce(new.title, ''))), 'A')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(concat_ws(' ', new.brand, v_category_name))), 'B')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(coalesce(new.description, ''))), 'C')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(concat_ws(' ',
         new.search_keywords, new.supplier_product_id, new.supplier_category_raw,
         new.category_image_label, new.category_text_label,
         new.sizes::text, new.colors::text
       ))), 'D');

  return new;
end;
$$;

drop trigger if exists trg_products_search_vector on public.products;
create trigger trg_products_search_vector
before insert or update of title, brand, description, category_id, search_keywords,
  supplier_product_id, supplier_category_raw, category_image_label,
  category_text_label, sizes, colors
on public.products
for each row execute function public.mmb_refresh_product_search_vector();

create or replace function public.mmb_refresh_search_vectors_for_category()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  update public.products
  set category_id = category_id
  where category_id = new.id;
  return new;
end;
$$;

drop trigger if exists trg_categories_refresh_product_search on public.categories;
create trigger trg_categories_refresh_product_search
after update of name on public.categories
for each row
when (old.name is distinct from new.name)
execute function public.mmb_refresh_search_vectors_for_category();

update public.products p
set search_vector =
      setweight(to_tsvector('simple', public.mmb_normalize_search(coalesce(p.title, ''))), 'A')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(concat_ws(' ', p.brand, c.name))), 'B')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(coalesce(p.description, ''))), 'C')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(concat_ws(' ',
         p.search_keywords, p.supplier_product_id, p.supplier_category_raw,
         p.category_image_label, p.category_text_label,
         p.sizes::text, p.colors::text
       ))), 'D')
from public.categories c
where c.id = p.category_id;

update public.products p
set search_vector =
      setweight(to_tsvector('simple', public.mmb_normalize_search(coalesce(p.title, ''))), 'A')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(concat_ws(' ', p.brand, ''))), 'B')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(coalesce(p.description, ''))), 'C')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(concat_ws(' ',
         p.search_keywords, p.supplier_product_id, p.supplier_category_raw,
         p.category_image_label, p.category_text_label,
         p.sizes::text, p.colors::text
       ))), 'D')
where p.search_vector is null;

create index if not exists products_search_vector_gin_idx
  on public.products using gin (search_vector);

create or replace function public.mmb_search_products(
  p_query text,
  p_limit integer default 40,
  p_offset integer default 0,
  p_category_id text default null,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_in_stock_only boolean default false
)
returns table(product_id text, relevance real)
language sql
stable
set search_path = public, extensions, pg_temp
as $function$
  with q as (
    select
      public.mmb_normalize_search(left(coalesce(p_query, ''), 120)) as query_text,
      public.mmb_search_query_variants(p_query) as query_variants
  ),
  prepared as (
    select
      q.query_text,
      cardinality(regexp_split_to_array(q.query_text, '\\s+')) as token_count,
      case when q.query_text = '' then null::tsquery
        else websearch_to_tsquery('simple', array_to_string(q.query_variants, ' OR ')) end as tsq
    from q
  ),
  source_rows as (
    select
      p.id, p.title, p.brand, p.description, p.search_keywords,
      p.category_id, p.price, p.stock, p.variant_stock,
      c.name as category_name,
      q.query_text, q.token_count, q.tsq,
      p.search_vector
    from public.products p
    left join public.categories c on c.id = p.category_id
    cross join prepared q
    where q.query_text <> ''
      and coalesce(p.is_active, false) = true
      and (p_category_id is null or p.category_id = p_category_id)
      and (p_min_price is null or p.price >= p_min_price)
      and (p_max_price is null or p.price <= p_max_price)
      and (
        not coalesce(p_in_stock_only, false)
        or coalesce(p.stock, 0) > 0
        or exists (
          select 1
          from jsonb_each_text(
            case when jsonb_typeof(p.variant_stock) = 'object'
              then p.variant_stock else '{}'::jsonb end
          ) as variant(key, quantity)
          where variant.quantity ~ '^[0-9]+$'
            and variant.quantity::integer > 0
        )
      )
  ),
  candidates as (
    select
      s.id,
      (
        case when public.mmb_normalize_search(s.title) = s.query_text then 140.0 else 0 end
        + case when lower(s.title) like lower(s.query_text) || '%' then 65.0 else 0 end
        + case when public.mmb_normalize_search(s.title) like '%' || s.query_text || '%' then 42.0 else 0 end
        + case when public.mmb_normalize_search(coalesce(s.brand, '')) = s.query_text then 48.0 else 0 end
        + case when public.mmb_normalize_search(coalesce(s.brand, '')) like '%' || s.query_text || '%' then 22.0 else 0 end
        + 42.0 * ts_rank_cd(s.search_vector, s.tsq, 32)
        + 20.0 * similarity(public.mmb_normalize_search(s.title), s.query_text)
        + 10.0 * similarity(public.mmb_normalize_search(coalesce(s.brand, '')), s.query_text)
        + 8.0 * similarity(public.mmb_normalize_search(coalesce(s.search_keywords, '')), s.query_text)
        + case when s.query_text like '% %'
            and public.mmb_normalize_search(coalesce(s.description, '')) like '%' || s.query_text || '%'
          then 7.0 else 0 end
        + case when s.token_count = 1
            then 4.0 * similarity(public.mmb_normalize_search(coalesce(s.category_name, '')), s.query_text)
          else 0 end
      )::real as score
    from source_rows s
    where
      s.search_vector @@ s.tsq
      or public.mmb_normalize_search(s.title) % s.query_text
      or public.mmb_normalize_search(coalesce(s.brand, '')) % s.query_text
      or public.mmb_normalize_search(coalesce(s.search_keywords, '')) % s.query_text
      or (
        s.token_count = 1
        and public.mmb_normalize_search(coalesce(s.category_name, '')) % s.query_text
      )
      or public.mmb_normalize_search(s.title) like '%' || s.query_text || '%'
      or public.mmb_normalize_search(coalesce(s.search_keywords, '')) like '%' || s.query_text || '%'
      or (
        s.query_text like '% %'
        and public.mmb_normalize_search(coalesce(s.description, '')) like '%' || s.query_text || '%'
      )
  )
  select id, score
  from candidates
  where score > 0
  order by score desc, id
  limit least(greatest(coalesce(p_limit, 40), 1), 500)
  offset greatest(coalesce(p_offset, 0), 0);
$function$;
