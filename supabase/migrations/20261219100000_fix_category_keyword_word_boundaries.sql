-- Prevent category keyword matches inside unrelated words.
-- Example: the Bengali keyword "শাল" must not match the middle of "মসলা".
create or replace function public.resolve_product_category(
  p_supplier_id text,
  p_external_category text,
  p_title text,
  p_description text default ''
) returns jsonb
language plpgsql
set search_path=public,private
as $function$
declare
  v_external text := public.normalize_category_text(p_external_category);
  v_title text := public.normalize_category_text(p_title);
  v_description text := public.normalize_category_text(p_description);
  v_category_id text;
  v_exact_label_id text;
  v_confidence numeric(5,4);
  v_best_score numeric := 0;
  v_second_score numeric := 0;
  v_candidates jsonb := '[]'::jsonb;
begin
  if current_user not in ('postgres','service_role') and not private.can_manage_products() then
    raise exception 'Not authorized to resolve product categories';
  end if;

  select m.category_id into v_category_id
  from public.supplier_category_mappings m
  where m.supplier_id=p_supplier_id
    and m.normalized_external_category=v_external
  limit 1;
  if v_category_id is not null then
    return jsonb_build_object('category_id',v_category_id,'confidence',1.0,
      'match_type','approved_supplier_mapping','status','auto');
  end if;

  -- Pad normalized text and keyword so only complete word/phrase matches count.
  with source_text as (
    select ' '||v_title||' ' as title_text,
           ' '||v_description||' ' as description_text
  ), scored as (
    select k.category_id,
      sum(k.weight * case
        when k.field_scope in ('title','both')
          and s.title_text like '% '||k.normalized_keyword||' %' then 4
        when k.field_scope in ('description','both')
          and s.description_text like '% '||k.normalized_keyword||' %' then 0.5
        else 0 end) score
    from public.category_keywords k
    cross join source_text s
    where (k.field_scope in ('title','both')
             and s.title_text like '% '||k.normalized_keyword||' %')
       or (k.field_scope in ('description','both')
             and s.description_text like '% '||k.normalized_keyword||' %')
    group by k.category_id
  ), ranked as (
    select s.category_id,s.score,row_number() over(order by s.score desc) rn
    from scored s where s.score>0
  )
  select max(score) filter(where rn=1),max(score) filter(where rn=2),
    coalesce(jsonb_agg(jsonb_build_object('category_id',category_id,'score',score)
      order by score desc) filter(where rn<=3),'[]'::jsonb)
  into v_best_score,v_second_score,v_candidates
  from ranked;

  select c.id into v_exact_label_id
  from public.categories c
  where v_external<>'' and public.normalize_category_text(c.name)=v_external
    and c.is_active=true
  limit 1;
  if v_exact_label_id is null then
    select a.category_id into v_exact_label_id
    from public.category_aliases a
    where v_external<>'' and a.normalized_alias=v_external
    limit 1;
  end if;

  if coalesce(v_best_score,0)>=8
     and coalesce(v_best_score,0)-coalesce(v_second_score,0)>=3 then
    v_category_id:=v_candidates->0->>'category_id';
    v_confidence:=0.90;
    return jsonb_build_object('category_id',v_category_id,'confidence',v_confidence,
      'match_type','title_keyword_consensus','status','auto','candidates',v_candidates);
  end if;

  if v_exact_label_id is not null then
    return jsonb_build_object('category_id',null,'suggested_category_id',v_exact_label_id,
      'confidence',0.55,'match_type','unverified_supplier_label_or_alias','status','review',
      'candidates',v_candidates);
  end if;

  if coalesce(v_best_score,0)>0 then
    return jsonb_build_object('category_id',null,
      'suggested_category_id',v_candidates->0->>'category_id',
      'confidence',least(0.79,coalesce(v_best_score,0)/20),
      'match_type','weak_or_conflicting_text','status','review','candidates',v_candidates);
  end if;

  return jsonb_build_object('category_id',null,'confidence',0,
    'match_type','manual_review','status','review','candidates',v_candidates);
end;
$function$;
