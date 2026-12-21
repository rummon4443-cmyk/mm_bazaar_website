-- MM BAZAAR: stronger bilingual, typo-tolerant catalogue search.
-- Keep the existing RPC signature so current website clients remain compatible.

create index if not exists products_search_keywords_trgm_idx
  on public.products using gin (search_keywords gin_trgm_ops);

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
      public.mmb_normalize_search(left(coalesce(p_query, ''), 120)) as query_text
  ),
  prepared as (
    select
      q.query_text,
      case
        when q.query_text = '' then null::tsquery
        else websearch_to_tsquery('simple', q.query_text)
      end as tsq
    from q
  ),
  candidates as (
    select
      p.id,
      (
        case when public.mmb_normalize_search(p.title) = q.query_text then 120.0 else 0 end
        + case when lower(p.title) like lower(q.query_text) || '%' then 55.0 else 0 end
        + case when public.mmb_normalize_search(p.title) like '%' || q.query_text || '%' then 34.0 else 0 end
        + case when public.mmb_normalize_search(coalesce(p.brand, '')) = q.query_text then 42.0 else 0 end
        + case when public.mmb_normalize_search(coalesce(p.brand, '')) like '%' || q.query_text || '%' then 18.0 else 0 end
        + 24.0 * ts_rank_cd(
            to_tsvector(
              'simple',
              public.mmb_normalize_search(
                concat_ws(' ', p.title, p.brand, p.search_keywords, c.name, p.description,
                  p.supplier_product_id, p.sizes::text, p.colors::text)
              )
            ),
            q.tsq
          )
        + 16.0 * similarity(lower(p.title), q.query_text)
        + 10.0 * similarity(lower(coalesce(p.brand, '')), q.query_text)
        + 15.0 * word_similarity(q.query_text, coalesce(p.search_keywords, ''))
        + 3.0 * word_similarity(q.query_text, coalesce(p.description, ''))
        + 5.0 * similarity(public.mmb_normalize_search(coalesce(c.name, '')), q.query_text)
      )::real as score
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
      and (
        to_tsvector(
          'simple',
          public.mmb_normalize_search(
            concat_ws(' ', p.title, p.brand, p.search_keywords, c.name, p.description,
              p.supplier_product_id, p.sizes::text, p.colors::text)
          )
        ) @@ q.tsq
        or lower(p.title) % q.query_text
        or lower(coalesce(p.brand, '')) % q.query_text
        or public.mmb_normalize_search(coalesce(c.name, '')) % q.query_text
        or q.query_text <% coalesce(p.search_keywords, '')
        or public.mmb_normalize_search(p.title) like '%' || q.query_text || '%'
      )
  )
  select id, score
  from candidates
  where score > 0
  order by score desc, id
  limit least(greatest(coalesce(p_limit, 40), 1), 500)
  offset greatest(coalesce(p_offset, 0), 0);
$function$;

comment on function public.mmb_search_products(text, integer, integer, text, numeric, numeric, boolean)
  is 'Bilingual product search with full-text relevance, product keyword aliases, trigram typo tolerance, and stock/price/category filters.';
