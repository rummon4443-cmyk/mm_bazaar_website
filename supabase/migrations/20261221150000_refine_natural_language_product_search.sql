CREATE OR REPLACE FUNCTION public.mmb_search_products(p_query text, p_limit integer DEFAULT 40, p_offset integer DEFAULT 0, p_category_id text DEFAULT NULL::text, p_min_price numeric DEFAULT NULL::numeric, p_max_price numeric DEFAULT NULL::numeric, p_in_stock_only boolean DEFAULT false)
 RETURNS TABLE(product_id text, relevance real)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  with raw_query as (
    select translate(left(coalesce(p_query, ''), 120),
      '০১২৩৪৫৬৭৮৯', '0123456789') as raw_term
  ),
  extracted as (
    select
      raw_term,
      regexp_match(raw_term, '([0-9]+)[[:space:]]*(?:-|থেকে|to)[[:space:]]*([0-9]+)') as range_parts,
      regexp_match(raw_term, '([0-9]+)[[:space:]]*(টাকার|টাকা|taka|tk)?[[:space:]]*(এর[[:space:]]*মধ্যে|মধ্যে|পর্যন্ত)') as bangla_budget,
      regexp_match(raw_term, '(under|below|within|up to|max(imum)?|less than)[[:space:]]*([0-9]+)') as english_budget,
      (raw_term ~* '(কম[[:space:]]*দামের|সস্তা|cheap|affordable|low[[:space:]]*price|budget)') as prefers_low_price
    from raw_query
  ),
  cleaned as (
    select
      case when range_parts is not null then range_parts[1]::numeric else null end as parsed_min_price,
      case
        when range_parts is not null then range_parts[2]::numeric
        when bangla_budget is not null then bangla_budget[1]::numeric
        when english_budget is not null then english_budget[3]::numeric
        else null
      end as parsed_max_price,
      prefers_low_price,
      public.mmb_normalize_search(
        btrim(regexp_replace(
          regexp_replace(
            raw_term,
            '([0-9]+)[[:space:]]*(?:-|থেকে|to)[[:space:]]*([0-9]+)',
            ' ',
            'gi'
          ),
          '([0-9]+)[[:space:]]*(টাকার|টাকা|taka|tk)?[[:space:]]*(এর[[:space:]]*মধ্যে|মধ্যে|পর্যন্ত)|(under|below|within|up to|max(imum)?|less than)[[:space:]]*[0-9]+|কম[[:space:]]*দামের|সস্তা|cheap|affordable|low[[:space:]]*price|budget|টাকার|টাকা|taka|tk|এর[[:space:]]*মধ্যে|মধ্যে|পর্যন্ত',
          ' ',
          'gi'
        ))
      ) as query_text
    from extracted
  ),
  expanded as (
    select
      c.*,
      array(
        select distinct v
        from unnest(
          array_cat(
            public.mmb_search_query_variants(c.query_text),
            array[
              regexp_replace(c.query_text, E'\\\\mred\\\\M', 'লাল', 'gi'),
              regexp_replace(c.query_text, 'লাল', 'red', 'gi'),
              regexp_replace(c.query_text, E'\\\\mblack\\\\M', 'কালো', 'gi'),
              regexp_replace(c.query_text, 'কালো', 'black', 'gi'),
              regexp_replace(c.query_text, E'\\\\mwhite\\\\M', 'সাদা', 'gi'),
              regexp_replace(c.query_text, 'সাদা', 'white', 'gi'),
              regexp_replace(c.query_text, E'\\\\mblue\\\\M', 'নীল', 'gi'),
              regexp_replace(c.query_text, 'নীল', 'blue', 'gi'),
              regexp_replace(c.query_text, E'\\\\mgreen\\\\M', 'সবুজ', 'gi'),
              regexp_replace(c.query_text, 'সবুজ', 'green', 'gi'),
              regexp_replace(c.query_text, E'\\\\mpink\\\\M', 'গোলাপি', 'gi'),
              regexp_replace(c.query_text, 'গোলাপি', 'pink', 'gi'),
              regexp_replace(c.query_text, E'\\\\myellow\\\\M', 'হলুদ', 'gi'),
              regexp_replace(c.query_text, 'হলুদ', 'yellow', 'gi'),
              regexp_replace(c.query_text, E'\\\\mbrown\\\\M', 'বাদামি', 'gi'),
              regexp_replace(c.query_text, 'বাদামি', 'brown', 'gi'),
              regexp_replace(c.query_text, E'\\\\mgray\\\\M|\\\\mgrey\\\\M', 'ধূসর', 'gi'),
              regexp_replace(c.query_text, 'ধূসর', 'gray', 'gi')
            ]
          )
        ) as variants(v)
        where v <> ''
      ) as query_variants
    from cleaned c
  ),
  prepared as (
    select
      e.query_text,
      e.parsed_min_price,
      e.parsed_max_price,
      e.prefers_low_price,
      case when e.query_text = '' then null::tsquery
        else websearch_to_tsquery('simple', array_to_string(e.query_variants, ' OR '))
      end as tsq,
      cardinality(regexp_split_to_array(e.query_text, '[[:space:]]+')) as token_count
    from expanded e
  ),
  source_rows as (
    select
      p.id, p.title, p.brand, p.description, p.search_keywords,
      p.category_id, p.price, p.stock, p.variant_stock,
      c.name as category_name,
      q.query_text, q.token_count, q.tsq, q.prefers_low_price,
      p.search_vector
    from public.products p
    left join public.categories c on c.id = p.category_id
    cross join prepared q
    where q.query_text <> ''
      and coalesce(p.is_active, false) = true
      and (p_category_id is null or p.category_id = p_category_id)
      and p.price >= greatest(coalesce(p_min_price, 0), coalesce(q.parsed_min_price, 0))
      and p.price <= least(coalesce(p_max_price, 999999999), coalesce(q.parsed_max_price, 999999999))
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
      )::real as score,
      s.price,
      s.prefers_low_price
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
  select
    id,
    case
      when prefers_low_price
        then (100000.0 / greatest(price, 1)) + (score / 10000.0)
      else score
    end as score
  from candidates
  where score > 0
  order by 2 desc, id
  limit least(greatest(coalesce(p_limit, 40), 1), 500)
  offset greatest(coalesce(p_offset, 0), 0);
$function$
;
