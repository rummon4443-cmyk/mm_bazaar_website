-- MM BAZAAR search precision repair.
-- The search vector excludes noisy legacy aliases and descriptions so an unrelated
-- phrase in generated SEO text cannot independently match a product.
create or replace function public.mmb_refresh_product_search_vector()
returns trigger
language plpgsql
set search_path = public, extensions, pg_temp
as $$
declare v_category_name text;
begin
  select c.name into v_category_name from public.categories c where c.id = new.category_id;
  if nullif(btrim(coalesce(new.search_keywords,'')), '') is null then
    new.search_keywords := concat_ws(' ', new.title, new.brand, v_category_name,
      new.supplier_category_raw, new.category_image_label, new.category_text_label,
      new.description, new.sizes::text, new.colors::text);
  end if;
  new.search_vector :=
      setweight(to_tsvector('simple', public.mmb_normalize_search(coalesce(new.title,''))), 'A')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(concat_ws(' ',
         new.brand, v_category_name, new.supplier_category_raw,
         new.category_image_label, new.category_text_label))), 'B')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(concat_ws(' ',
         new.supplier_product_id, new.sizes::text, new.colors::text))), 'D');
  return new;
end;
$$;

update public.products p
set search_vector =
      setweight(to_tsvector('simple', public.mmb_normalize_search(coalesce(p.title,''))), 'A')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(concat_ws(' ',
         p.brand, c.name, p.supplier_category_raw, p.category_image_label, p.category_text_label))), 'B')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(concat_ws(' ',
         p.supplier_product_id, p.sizes::text, p.colors::text))), 'D')
from public.categories c where c.id = p.category_id;

update public.products p
set search_vector =
      setweight(to_tsvector('simple', public.mmb_normalize_search(coalesce(p.title,''))), 'A')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(concat_ws(' ',
         p.brand, p.supplier_category_raw, p.category_image_label, p.category_text_label))), 'B')
    || setweight(to_tsvector('simple', public.mmb_normalize_search(concat_ws(' ',
         p.supplier_product_id, p.sizes::text, p.colors::text))), 'D')
where p.category_id is null;

-- Keep the original curated synonym map as a fallback, but separate sandals,
-- footwear and shoe-care products.
alter function public.mmb_search_query_variants(text)
rename to mmb_search_query_variants_legacy;

create or replace function public.mmb_search_query_variants(p_query text)
returns text[]
language sql
immutable
parallel safe
set search_path to 'public', 'pg_temp'
as $function$
  with q as (
    select public.mmb_normalize_search(left(coalesce(p_query,''),120)) as term
  )
  select case
    when term = any(array['স্যান্ডেল','sandal','sandals'])
      then array['স্যান্ডেল','sandal','sandals','slipper','slippers','স্লিপার']
    when term = any(array['জুতা','জুতো'])
      then array['জুতা','জুতো','footwear','sneaker','sneakers','slipper','slippers','স্লিপার']
    when term = any(array['shoe','shoes','footwear','sneaker','sneakers'])
      then array['footwear','sneaker','sneakers','slipper','slippers','স্লিপার']
    when term = any(array['bag','bags','ব্যাগ','ব্যাকপ্যাক','backpack','handbag','হ্যান্ডব্যাগ'])
      then array['bag','bags','ব্যাগ','ব্যাকপ্যাক','backpack','handbag','হ্যান্ডব্যাগ','purse','hand bag']
    else public.mmb_search_query_variants_legacy(p_query)
  end
  from q;
$function$;

-- Patch the current stable RPC definition without changing its public signature.
do $$
declare v_def text;
begin
  select pg_get_functiondef('public.mmb_search_products(text,integer,integer,text,numeric,numeric,boolean)'::regprocedure)
  into v_def;

  v_def := replace(
    v_def,
    'or public.mmb_normalize_search(s.title) % s.query_text',
    'or (public.mmb_normalize_search(s.title) % s.query_text
      and not (s.query_text in (''shoe'',''shoes'',''জুতা'',''জুতো'',''স্যান্ডেল'',''sandal'',''sandals'',''footwear'')
        and s.title ~* ''(polish|cream|spray|deodorant|cleaner|protector|massager)''))'
  );

  v_def := replace(
    v_def,
    'and (q.color_intent is null or',
    'and not (q.query_text in (''shoe'',''shoes'',''জুতা'',''জুতো'',''স্যান্ডেল'',''sandal'',''sandals'',''footwear'')
      and p.title ~* ''(polish|cream|spray|deodorant|cleaner|protector|massager)'')
    and (q.color_intent is null or'
  );

  if v_def like '%and not (q.query_text in (%' then
    execute v_def;
  else
    raise exception 'Could not safely patch footwear search filters';
  end if;
end $$;


-- Final curated aliases: sandals and footwear must not resolve to shoe-care items.
create or replace function public.mmb_search_query_variants(p_query text)
returns text[]
language sql
immutable
parallel safe
set search_path to 'public', 'pg_temp'
as $function$
  with q as (
    select public.mmb_normalize_search(left(coalesce(p_query,''),120)) as term
  )
  select case
    when term = any(array['স্যান্ডেল','sandal','sandals'])
      then array['স্যান্ডেল','sandal','sandals','slipper','slippers','স্লিপার']
    when term = any(array['জুতা','জুতো'])
      then array['জুতা','জুতো','footwear','sneaker','sneakers','slipper','slippers','স্লিপার']
    when term = any(array['shoe','shoes','footwear','sneaker','sneakers'])
      then array['footwear','sneaker','sneakers','slipper','slippers','স্লিপার']
    else public.mmb_search_query_variants_legacy(p_query)
  end
  from q;
$function$;

-- Exclude shoe-care products from footwear intent before ranking.
do $$
declare v_def text;
begin
 select pg_get_functiondef('public.mmb_search_products(text,integer,integer,text,numeric,numeric,boolean)'::regprocedure) into v_def;
 v_def := replace(
   v_def,
   'and (q.color_intent is null or',
   'and not (q.query_text in (''shoe'',''shoes'',''জুতা'',''জুতো'',''স্যান্ডেল'',''sandal'',''sandals'',''footwear'')
     and p.title ~* ''(polish|cream|spray|deodorant|cleaner|protector|massager)'')
   and (q.color_intent is null or'
 );
 if v_def like '%and not (q.query_text in (%' then execute v_def;
 else raise exception 'Could not safely add footwear product-type exclusion'; end if;
end $$;

-- Use curated multi-word aliases for phrases such as women's clothing and winter wear.
do $$
declare v_def text;
begin
 select pg_get_functiondef('public.mmb_search_products(text,integer,integer,text,numeric,numeric,boolean)'::regprocedure) into v_def;
 v_def := replace(
   v_def,
   'case when c.query_text='''' then null::tsquery
       when cardinality(regexp_split_to_array(c.query_text,''[[:space:]]+''))=1
         then websearch_to_tsquery(''simple'',array_to_string(public.mmb_search_query_variants(c.query_text),'' OR ''))
       else plainto_tsquery(''simple'',c.query_text) end tsq',
   'case when c.query_text='''' then null::tsquery
       else websearch_to_tsquery(''simple'',array_to_string(public.mmb_search_query_variants(c.query_text),'' OR '')) end tsq'
 );
 if v_def like '%else websearch_to_tsquery(''simple'',array_to_string(public.mmb_search_query_variants(c.query_text),'' OR '')) end tsq%' then execute v_def;
 else raise exception 'Could not safely restore multiword aliases'; end if;
end $$;
