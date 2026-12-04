-- Visual category audit metadata and conservative supplier-label handling.
alter table public.products
  add column if not exists category_image_label text,
  add column if not exists category_image_confidence numeric(5,4),
  add column if not exists category_text_label text,
  add column if not exists category_ai_model text,
  add column if not exists category_ai_notes text,
  add column if not exists category_ai_checked_at timestamptz,
  add column if not exists category_ai_status text not null default 'not_checked',
  add column if not exists category_previous_id text;

alter table public.product_category_reviews
  add column if not exists previous_category_id text;

create index if not exists idx_products_category_ai_queue
  on public.products (category_ai_status, created_at)
  where category_locked=false;

create or replace function public.admin_can_manage_products()
returns boolean
language sql
stable
set search_path=public,private
as $$ select private.can_manage_products(); $$;

revoke all on function public.admin_can_manage_products() from public, anon;
grant execute on function public.admin_can_manage_products() to authenticated;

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

  -- Only an explicitly approved supplier mapping is authoritative.
  select m.category_id into v_category_id
  from public.supplier_category_mappings m
  where m.supplier_id=p_supplier_id
    and m.normalized_external_category=v_external
  limit 1;
  if v_category_id is not null then
    return jsonb_build_object('category_id',v_category_id,'confidence',1.0,
      'match_type','approved_supplier_mapping','status','auto');
  end if;

  -- Score product-title evidence separately. Description is only supporting evidence.
  with scored as (
    select k.category_id,
      sum(k.weight * case
        when k.field_scope in ('title','both') and v_title like '%'||k.normalized_keyword||'%' then 4
        when k.field_scope in ('description','both') and v_description like '%'||k.normalized_keyword||'%' then 0.5
        else 0 end) score
    from public.category_keywords k
    where (k.field_scope in ('title','both') and v_title like '%'||k.normalized_keyword||'%')
       or (k.field_scope in ('description','both') and v_description like '%'||k.normalized_keyword||'%')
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

  -- Supplier labels are candidates, never proof by themselves.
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

create or replace function public.capture_product_category_review()
returns trigger
language plpgsql
set search_path=public
as $function$
begin
  if new.category_review_status='pending' and new.category_id is null then
    insert into public.product_category_reviews(
      product_id,raw_category,previous_category_id,suggested_category_id,confidence,match_type,status,candidates
    )
    values(
      new.id,new.supplier_category_raw,new.category_previous_id,null,new.category_confidence,
      new.category_match_type,'pending','[]'::jsonb
    )
    on conflict(product_id) do update
      set raw_category=coalesce(excluded.raw_category,public.product_category_reviews.raw_category),
          previous_category_id=coalesce(excluded.previous_category_id,public.product_category_reviews.previous_category_id),
          suggested_category_id=excluded.suggested_category_id,
          confidence=excluded.confidence,
          match_type=excluded.match_type,
          candidates=excluded.candidates,
          status='pending',
          reviewed_at=null,
          reviewed_by=null,
          updated_at=now();
  end if;
  return new;
end;
$function$;
