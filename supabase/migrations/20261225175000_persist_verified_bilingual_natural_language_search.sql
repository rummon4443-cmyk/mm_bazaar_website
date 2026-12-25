-- Persist the verified live bilingual natural-language product search implementation.
create extension if not exists fuzzystrmatch with schema extensions;

CREATE OR REPLACE FUNCTION public.mmb_normalize_search(p_text text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select trim(regexp_replace(
    replace(replace(replace(replace(lower(coalesce(p_text,'')),
      'ড়','ড়'),'য়','য়'),'়',''),'‌',''),
    '[^[:alnum:]\u0980-\u09FF]+',' ','g'
  ));
$function$


CREATE OR REPLACE FUNCTION public.mmb_search_products(p_query text, p_limit integer DEFAULT 40, p_offset integer DEFAULT 0, p_category_id text DEFAULT NULL::text, p_min_price numeric DEFAULT NULL::numeric, p_max_price numeric DEFAULT NULL::numeric, p_in_stock_only boolean DEFAULT false)
 RETURNS TABLE(product_id text, relevance real)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
with raw as (select left(coalesce(p_query,''),120) raw_term),
normalized as (select raw_term,public.mmb_normalize_search(raw_term) query_text from raw),
tokens as (
 select n.*,
  array(select distinct t from unnest(regexp_split_to_array(n.query_text,'[[:space:]]+')) t
   where length(t)>1 and translate(t::text,'0123456789','') <> '' and t not in ('the','and','for','with','from','এর','ও','এবং','জন্য','cheap','affordable','budget','under','below','within','less','than','price','কম','দামের','দাম','সস্তা','টাকার','টাকা','taka','মধ্যে','মূল্যে','রেঞ্জে','red','black','white','blue','green','pink','yellow','brown','gray','grey','লাল','কালো','সাদা','নীল','সবুজ','গোলাপি','হলুদ','বাদামি','ধূসর')) useful_tokens,
  case
   when n.query_text in ('burqa','burka','borka','borkha','borqa','বোরকা','বোরখা','বুরকা') then array['burqa','burka','borka','borkha','borqa','abaya']
   when n.query_text in ('panjabi','punjabi','pajabi','পাঞ্জাবি','পাঞ্জাবী','kurta') then array['panjabi','punjabi','pajabi','kurta']
   when n.query_text in ('watch','watches','ghori','ghodi','ঘড়ি','ঘড়ি','হাতঘড়ি') then array['watch','watches','ghori','ghodi']
   when n.query_text in ('saree','sari','shari','শাড়ি','শাড়ি') then array['saree','sari','shari','shadi']
   when n.query_text in ('shirt','shirts','tshirt','t-shirt','শার্ট','গেঞ্জি') then array['shirt','shirts','tshirt','t-shirt']
   else array[]::text[] end alias_tokens,
  case
   when n.raw_term ~* '(^|[^a-z])red([^a-z]|$)' or n.raw_term like '%লাল%' then 'red'
   when n.raw_term ~* '(^|[^a-z])black([^a-z]|$)' or n.raw_term like '%কালো%' then 'black'
   when n.raw_term ~* '(^|[^a-z])white([^a-z]|$)' or n.raw_term like '%সাদা%' then 'white'
   when n.raw_term ~* '(^|[^a-z])blue([^a-z]|$)' or n.raw_term like '%নীল%' then 'blue'
   when n.raw_term ~* '(^|[^a-z])green([^a-z]|$)' or n.raw_term like '%সবুজ%' then 'green'
   when n.raw_term ~* '(^|[^a-z])pink([^a-z]|$)' or n.raw_term like '%গোলাপি%' then 'pink'
   when n.raw_term ~* '(^|[^a-z])yellow([^a-z]|$)' or n.raw_term like '%হলুদ%' then 'yellow'
   when n.raw_term ~* '(^|[^a-z])brown([^a-z]|$)' or n.raw_term like '%বাদামি%' then 'brown'
   when n.raw_term ~* '(^|[^a-z])(gray|grey)([^a-z]|$)' or n.raw_term like '%ধূসর%' then 'gray'
   else null end color_intent,
  n.raw_term ~* '(কম[[:space:]]*দামের|সস্তা|cheap|affordable|low[[:space:]]*price|budget)' prefers_low_price,
  nullif(substring(translate(n.raw_term,'০১২৩৪৫৬৭৮৯','0123456789') from '(?:under|below|within|less than|টাকার মধ্যে|এর মধ্যে|দামের মধ্যে)[^0-9]*([0-9]{2,7})'),'')::numeric price_ceiling,
  case when n.raw_term ~* '(women|woman|ladies|lady|female|মেযে|মেয়ে|মেয়ে|মহিলা|নারী)' then 'women'
       when n.raw_term ~* '(men|man|mens|gents|পুরুষ|ছেলে)' then 'men'
       when n.raw_term ~* '(kids|kid|baby|children|child|বাচ্চা|শিশু|বেবি)' then 'kids' else null end gender_intent
 from normalized n
),
source as (
 select p.id,p.title,p.price,p.stock,p.variant_stock,p.colors,p.search_keywords,p.description,p.brand,c.name category_name,
  public.mmb_normalize_search(concat_ws(' ',p.title,p.brand,regexp_replace(coalesce(p.search_keywords,''),'(necklace necklaces pendant chain|bag bags handbag backpack purse|earphone earphones headphone headphones headset|light lights lamp led light lights lamp led)',' ','gi'),p.description,c.name,p.sizes::text,p.colors::text)) searchable,
  public.mmb_normalize_search(concat_ws(' ',p.title,p.brand,c.name)) fuzzy_text,
  public.mmb_normalize_search(coalesce(p.title,'')) normalized_title,
  t.query_text,t.useful_tokens,cardinality(t.useful_tokens) token_count,t.alias_tokens,t.color_intent,t.prefers_low_price,t.price_ceiling,t.gender_intent
 from public.products p left join public.categories c on c.id=p.category_id cross join tokens t
 where t.query_text<>'' and cardinality(t.useful_tokens)>0 and coalesce(p.is_active,false)=true
  and (p_category_id is null or p.category_id=p_category_id)
  and p.price>=coalesce(p_min_price,0) and p.price<=least(coalesce(p_max_price,999999999),coalesce(t.price_ceiling,999999999))
  and (not coalesce(p_in_stock_only,false) or coalesce(p.stock,0)>0 or exists(
   select 1 from jsonb_each_text(case when jsonb_typeof(p.variant_stock)='object' then p.variant_stock else '{}'::jsonb end) v(key,quantity)
   where v.quantity ~ '^[0-9]+$' and v.quantity::integer>0))
  and not (t.query_text in ('panjabi','punjabi','pajabi','পাঞ্জাবি','পাঞ্জাবী','kurta')
       and coalesce(c.name,'') not ilike '%man fashion%'
       and p.title not ilike '%পাঞ্জাব%'
       and true)
  and (t.gender_intent is null or case t.gender_intent
    when 'women' then (coalesce(p.title,'')||' '||coalesce(c.name,'')) ~* '(women|woman|ladies|lady|female|মেযে|মেয়ে|মেয়ে|মহিলা|নারী)'
    when 'men' then (coalesce(p.title,'')||' '||coalesce(c.name,'')) ~* '(men|man|mens|gents|পুরুষ|ছেলে)'
    when 'kids' then (coalesce(p.title,'')||' '||coalesce(c.name,'')) ~* '(kids|kid|baby|children|child|বাচ্চা|শিশু|বেবি)'
    else true end)
  and (t.color_intent is null or case t.color_intent
   when 'red' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])red([^a-z]|$)|লাল'
   when 'black' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])black([^a-z]|$)|কালো'
   when 'white' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])white([^a-z]|$)|সাদা'
   when 'blue' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])blue([^a-z]|$)|নীল'
   when 'green' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])green([^a-z]|$)|সবুজ'
   when 'pink' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])pink([^a-z]|$)|গোলাপি'
   when 'yellow' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])yellow([^a-z]|$)|হলুদ'
   when 'brown' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])brown([^a-z]|$)|বাদামি'
   when 'gray' then (coalesce(p.colors::text,'')||' '||coalesce(p.title,'')) ~* '(^|[^a-z])(gray|grey)([^a-z]|$)|ধূসর'
   else true end)
),
scored as (
 select s.*,
  (case when s.normalized_title=s.query_text then 240.0
        when s.normalized_title like s.query_text||'%' then 160.0
        when s.normalized_title like '%'||s.query_text||'%' then 120.0 else 0 end
   +m.matched_count*30.0
   +case when s.searchable like '%'||s.query_text||'%' then 45.0 else 0 end
   +case when cardinality(s.alias_tokens)>0 and exists(
     select 1 from unnest(s.alias_tokens) a(token)
     join regexp_split_to_table(s.searchable,'[[:space:]]+') kw(word) on kw.word=a.token
   ) then 200.0 else 0 end) score
 from source s
 cross join lateral (
  select count(*) filter(where hit) matched_count
  from (
   select q.token,
    exists(
     select 1 from regexp_split_to_table(s.fuzzy_text,'[[:space:]]+') w(word)
     where w.word=q.token
       or w.word=any(case
         when q.token in ('women','woman','ladies','lady','female') then array['women','woman','ladies','lady','female']
         when q.token in ('men','man','mens','gents') then array['men','man','mens','gents']
         when q.token in ('kids','kid','baby','children','child') then array['kids','kid','baby','children','child']
         when q.token in ('বাচ্চাদের','শিশুদের','বেবি','শিশুর','bachchader','shishuder','baby') then array['kids','kid','baby','children','child']
         when q.token in ('পোশাক','জামা','কাপড়','কাপড়','poshak','jama','kapor') then array['dress','clothing','clothes','wear','apparel']
         when q.token in ('মেযেদের','মেয়েদের','মেয়েদের','নারীদের','মহিলাদের','meyeder','mohilader') then array['women','woman','ladies','lady','female']
         when q.token in ('ছেলেদের','পুরুষদের','cheleder','purushder') then array['men','mens','man','male','gents']
         when q.token in ('ঘড়ি','ঘড়ি','হাতঘড়ি','হাতঘড়ি','ghori','ghodi') then array['watch','watches']
         when q.token in ('শাড়ি','শাড়ি','শারী','shari','shadi') then array['saree','sari']
         when q.token in ('জুতা','জুতো','juta','juto') then array['shoe','shoes','footwear']
         when q.token in ('মোবাইল','ফোন','mobail','fono') then array['mobile','phone']
         when q.token in ('হুডি','hudi') then array['hoodie','hoodies']
         when q.token in ('জ্যাকেট','jacket') then array['jacket','jackets']
         when q.token in ('শার্ট','টি-শার্ট','গেঞ্জি','shirt','tshirt','t-shirt','shart') then array['shirt','shirts','tshirt','t-shirt','tee']
         else array[]::text[] end)
       or exists (
         select 1 from regexp_split_to_table(s.searchable,'[[:space:]]+') kw(word)
         where kw.word=any(case
           when q.token in ('burqa','burka','borka','borkha','borqa','বোরকা','বোরখা','বুরকা') then array['burqa','burka','borka','borkha','borqa','abaya']
           when q.token in ('panjabi','punjabi','pajabi','পাঞ্জাবি','পাঞ্জাবী','kurta') then array['panjabi','punjabi','pajabi','kurta']
           when q.token in ('watch','watches','ghori','ghodi','ঘড়ি','ঘড়ি','হাতঘড়ি') then array['watch','watches','ghori','ghodi']
           when q.token in ('saree','sari','shari','শাড়ি','শাড়ি') then array['saree','sari','shari','shadi']
           when q.token in ('shirt','shirts','tshirt','t-shirt','শার্ট','গেঞ্জি') then array['shirt','shirts','tshirt','t-shirt']
           else array[]::text[] end)
       )
      or (length(q.token)>=3 and w.word like q.token||'%')
      or (length(w.word)>=3 and q.token like w.word||'%')
      or (length(q.token)>=4 and q.token<>'shart' and extensions.levenshtein_less_equal(w.word,q.token,1)<=1)
      or (length(q.token)>=5 and length(w.word)=length(q.token) and exists(
       select 1 from generate_series(1,length(q.token)-1) i
       where substring(w.word from 1 for i-1)=substring(q.token from 1 for i-1)
        and substring(w.word from i for 1)=substring(q.token from i+1 for 1)
        and substring(w.word from i+1 for 1)=substring(q.token from i for 1)
        and substring(w.word from i+2)=substring(q.token from i+2)
      ))
    ) hit
   from unnest(s.useful_tokens) q(token)
  ) token_matches
 ) m
 where m.matched_count>=case when s.token_count<=2 then s.token_count when s.token_count=3 then 2 else greatest(2,ceil(s.token_count*0.7)::integer) end
  or (cardinality(s.alias_tokens)>0 and exists(
    select 1 from unnest(s.alias_tokens) a(token)
    join regexp_split_to_table(s.searchable,'[[:space:]]+') kw(word) on kw.word=a.token
  ))
)
select id,
 case when prefers_low_price then (100000.0/greatest(price,1))+(score/10000.0) else score end::real
from scored where score>0
order by 2 desc,id
limit least(greatest(coalesce(p_limit,40),1),500)
offset greatest(coalesce(p_offset,0),0);
$function$

