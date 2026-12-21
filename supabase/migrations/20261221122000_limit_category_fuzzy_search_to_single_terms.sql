-- Do not let a vaguely similar category label satisfy a multi-word query.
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
set search_path to 'public', 'extensions', 'pg_temp'
as $function$
  with q as (
    select
      public.mmb_normalize_search(left(coalesce(p_query, ''), 120)) as query_text,
      public.mmb_search_query_variants(p_query) as query_variants
  ),
  prepared as (
    select
      q.query_text,
      cardinality(regexp_split_to_array(q.query_text, '\s+')) as token_count,
      case when q.query_text = '' then null::tsquery
        else websearch_to_tsquery('simple', array_to_string(q.query_variants, ' OR ')) end as tsq
    from q
  ),
  source_rows as (
    select
      p.id,
      p.title,
      p.brand,
      p.description,
      p.category_id,
      p.price,
      p.stock,
      p.variant_stock,
      c.name as category_name,
      q.query_text,
      q.token_count,
      q.tsq,
      to_tsvector(
        'simple',
        public.mmb_normalize_search(
          concat_ws(' ', p.title, p.brand, c.name,
            p.supplier_product_id, p.sizes::text, p.colors::text)
        )
      ) as core_vector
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
        case when public.mmb_normalize_search(s.title) = s.query_text then 120.0 else 0 end
        + case when lower(s.title) like lower(s.query_text) || '%' then 55.0 else 0 end
        + case when public.mmb_normalize_search(s.title) like '%' || s.query_text || '%' then 34.0 else 0 end
        + case when public.mmb_normalize_search(coalesce(s.brand, '')) = s.query_text then 42.0 else 0 end
        + case when public.mmb_normalize_search(coalesce(s.brand, '')) like '%' || s.query_text || '%' then 18.0 else 0 end
        + 24.0 * ts_rank_cd(s.core_vector, s.tsq)
        + 16.0 * similarity(lower(s.title), s.query_text)
        + 10.0 * similarity(lower(coalesce(s.brand, '')), s.query_text)
        + case when s.query_text like '% %'
            and public.mmb_normalize_search(coalesce(s.description, '')) like '%' || s.query_text || '%'
          then 8.0 else 0 end
        + case when s.token_count = 1
            then 5.0 * similarity(public.mmb_normalize_search(coalesce(s.category_name, '')), s.query_text)
          else 0 end
      )::real as score
    from source_rows s
    where
      s.core_vector @@ s.tsq
      or lower(s.title) % s.query_text
      or lower(coalesce(s.brand, '')) % s.query_text
      or (
        s.token_count = 1
        and public.mmb_normalize_search(coalesce(s.category_name, '')) % s.query_text
      )
      or (
        s.query_text like '% %'
        and public.mmb_normalize_search(coalesce(s.description, '')) like '%' || s.query_text || '%'
      )
      or public.mmb_normalize_search(s.title) like '%' || s.query_text || '%'
  )
  select id, score
  from candidates
  where score > 0
  order by score desc, id
  limit least(greatest(coalesce(p_limit, 40), 1), 500)
  offset greatest(coalesce(p_offset, 0), 0);
$function$;
