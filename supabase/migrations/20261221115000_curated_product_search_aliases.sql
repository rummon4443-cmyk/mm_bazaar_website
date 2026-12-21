-- Curated query aliases search real product fields, not the noisy legacy
-- search_keywords column. This prevents unrelated generated aliases from matching.

create or replace function public.mmb_search_query_variants(p_query text)
returns text[]
language sql
immutable
parallel safe
set search_path to 'public', 'pg_temp'
as $function$
  with q as (
    select public.mmb_normalize_search(left(coalesce(p_query, ''), 120)) as term
  )
  select case
    when term = any(array['ঘড়ি','ঘড়ি','হাতঘড়ি','হাত ঘড়ি','ghori','ghodi','watch','watches','smartwatch','smart watch'])
      then array['ঘড়ি','ঘড়ি','হাতঘড়ি','ghori','ghodi','watch','watches','smartwatch','smart watch']
    when term = any(array['পাঞ্জাবি','পাঞ্জাবী','panjabi','punjabi','kurta'])
      then array['পাঞ্জাবি','পাঞ্জাবী','panjabi','punjabi','kurta']
    when term = any(array['bracelet','bracelets','braclet','braclets','bracelate','bracelat','bracellet','braslet','breslet','ব্রেসলেট','বালা','হাতের বালা','চুড়ি','চুড়ি'])
      then array['bracelet','bracelets','braclet','braclets','ব্রেসলেট','বালা','হাতের বালা','চুড়ি','চুড়ি','bangle','bangles','wristband']
    when term = any(array['abaya','আবায়া','আবায়া','বোরকা','বোরখা','বুরকা','burqa','borka','borkha'])
      then array['abaya','আবায়া','আবায়া','বোরকা','বোরখা','বুরকা','burqa','borka','borkha']
    when term = any(array['hijab','হিজাব','হিজাবের'])
      then array['hijab','হিজাব','হিজাবের','headscarf']
    when term = any(array['shoe','shoes','জুতা','জুতো','জুতা','footwear','sneaker','sneakers','স্যান্ডেল','স্যান্ডেল'])
      then array['shoe','shoes','জুতা','জুতো','footwear','sneaker','sneakers','স্যান্ডেল','sandal','sandals']
    when term = any(array['bag','bags','ব্যাগ','ব্যাকপ্যাক','backpack','handbag','হ্যান্ডব্যাগ'])
      then array['bag','bags','ব্যাগ','ব্যাকপ্যাক','backpack','handbag','হ্যান্ডব্যাগ','purse','wallet']
    when term = any(array['perfume','perfumes','পারফিউম','সুগন্ধি','attar','আতর'])
      then array['perfume','perfumes','পারফিউম','সুগন্ধি','attar','আতর','fragrance']
    when term = any(array['headphone','headphones','earphone','earphones','earbuds','হেডফোন','ইয়ারফোন','ইয়ারফোন'])
      then array['headphone','headphones','earphone','earphones','earbuds','হেডফোন','ইয়ারফোন','ইয়ারফোন']
    when term = any(array['mobile','phone','smartphone','মোবাইল','ফোন','স্মার্টফোন'])
      then array['mobile','phone','smartphone','মোবাইল','ফোন','স্মার্টফোন','handset']
    when term = any(array['charger','চার্জার','adapter','অ্যাডাপ্টার'])
      then array['charger','চার্জার','adapter','অ্যাডাপ্টার','charging adapter']
    when term = any(array['speaker','speakers','স্পিকার','মাইক','microphone'])
      then array['speaker','speakers','স্পিকার','মাইক','microphone','sound box']
    when term = any(array['jewelry','jewellery','জুয়েলারি','জুয়েলারি','গয়না','গয়না','গহনা'])
      then array['jewelry','jewellery','জুয়েলারি','জুয়েলারি','গয়না','গয়না','গহনা','ornament']
    else array[term]
  end
  from q;
$function$;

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
      case
        when q.query_text = '' then null::tsquery
        else websearch_to_tsquery('simple', array_to_string(q.query_variants, ' OR '))
      end as tsq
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
      q.tsq,
      to_tsvector(
        'simple',
        public.mmb_normalize_search(
          concat_ws(' ', p.title, p.brand, p.description, c.name,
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
        + 3.0 * word_similarity(s.query_text, coalesce(s.description, ''))
        + 5.0 * similarity(public.mmb_normalize_search(coalesce(s.category_name, '')), s.query_text)
      )::real as score
    from source_rows s
    where
      s.core_vector @@ s.tsq
      or lower(s.title) % s.query_text
      or lower(coalesce(s.brand, '')) % s.query_text
      or public.mmb_normalize_search(coalesce(s.category_name, '')) % s.query_text
      or public.mmb_normalize_search(s.title) like '%' || s.query_text || '%'
  )
  select id, score
  from candidates
  where score > 0
  order by score desc, id
  limit least(greatest(coalesce(p_limit, 40), 1), 500)
  offset greatest(coalesce(p_offset, 0), 0);
$function$;

comment on function public.mmb_search_products(text, integer, integer, text, numeric, numeric, boolean)
  is 'Bilingual hybrid product search with curated query aliases, typo-tolerant title/brand matching, and price/category/stock filters.';
