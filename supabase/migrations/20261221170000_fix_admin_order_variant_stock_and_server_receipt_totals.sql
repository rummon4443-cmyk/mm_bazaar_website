-- Restore variant inventory on admin cancellation and validate stock before admin fulfillment.
-- Return authoritative saved order totals and line items from the checkout RPC.

create or replace function public.admin_update_order_status(p_order_id text, p_new_status text)
returns void
language plpgsql
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_o record;
  v_item jsonb;
  v_prod record;
  v_qty integer;
  v_sz text;
  v_cl text;
  v_vk text;
  v_vs jsonb;
  v_variant_stock integer;
  v_sid text;
  v_ptotal numeric;
  v_stock_ded boolean;
  v_sup_billed boolean;
begin
  if not private.can_manage_orders() then raise exception 'অনুমতি নেই'; end if;
  if nullif(btrim(coalesce(p_new_status, '')), '') is null then
    raise exception 'অর্ডারের স্ট্যাটাস সঠিক নয়';
  end if;

  select * into v_o from public.orders where id = p_order_id for update;
  if not found then raise exception 'অর্ডার পাওয়া যায়নি'; end if;
  if v_o.status = 'cancelled' and p_new_status = 'cancelled' then return; end if;
  if v_o.status = 'refunded' then
    raise exception 'রিফান্ড সম্পন্ন অর্ডারের স্ট্যাটাস পরিবর্তন করা যাবে না';
  end if;

  v_stock_ded := coalesce(v_o.stock_deducted, false);
  v_sup_billed := coalesce(v_o.supplier_billed, false);

  if p_new_status in ('confirmed', 'processing', 'supplier_ordered', 'shipped', 'delivered') then
    if not v_stock_ded then
      for v_item in select value from jsonb_array_elements(coalesce(v_o.items, '[]'::jsonb)) loop
        v_qty := coalesce(nullif(v_item->>'qty', '')::integer, 1);
        if v_qty < 1 then raise exception 'অর্ডারের পণ্যের পরিমাণ সঠিক নয়'; end if;
        v_sz := coalesce(v_item->>'selectedSize', '');
        v_cl := coalesce(v_item->>'selectedColor', '');

        select * into v_prod from public.products where id = (v_item->>'id') for update;
        if not found then
          raise exception 'অর্ডারের একটি পণ্য আর পাওয়া যাচ্ছে না; স্টক যাচাই করা যায়নি';
        end if;

        v_vs := v_prod.variant_stock;
        if v_vs is not null and jsonb_typeof(v_vs) = 'object' and v_vs <> '{}'::jsonb then
          v_vk := coalesce(
            case when v_vs ? (v_sz || '|' || v_cl) then (v_sz || '|' || v_cl) end,
            case when v_vs ? (v_sz || '|') then (v_sz || '|') end,
            case when v_vs ? ('|' || v_cl) then ('|' || v_cl) end,
            case when v_vs ? '|' then '|' end
          );
          if v_vk is null then raise exception '% এর নির্বাচিত ভ্যারিয়েন্ট পাওয়া যাচ্ছে না', v_prod.title; end if;
          v_variant_stock := coalesce((v_vs->>v_vk)::integer, 0);
          if v_variant_stock < v_qty then
            raise exception '% এর নির্বাচিত ভ্যারিয়েন্টে পর্যাপ্ত স্টক নেই (অবশিষ্ট: %)', v_prod.title, v_variant_stock;
          end if;
          v_vs := jsonb_set(v_vs, array[v_vk], to_jsonb(v_variant_stock - v_qty));
        elsif coalesce(v_prod.stock, 0) < v_qty then
          raise exception '% এর পর্যাপ্ত স্টক নেই (অবশিষ্ট: %)', v_prod.title, coalesce(v_prod.stock, 0);
        end if;

        update public.products
        set stock = greatest(0, coalesce(stock, 0) - v_qty), variant_stock = v_vs
        where id = v_prod.id;
      end loop;
      v_stock_ded := true;
    end if;

    if not v_sup_billed then
      for v_item in select value from jsonb_array_elements(coalesce(v_o.items, '[]'::jsonb)) loop
        v_qty := greatest(1, coalesce(nullif(v_item->>'qty', '')::integer, 1));
        select * into v_prod from public.products where id = (v_item->>'id');
        v_sid := coalesce(nullif(v_item->>'supplierId', ''), v_prod.supplier_id);
        v_ptotal := coalesce(nullif((v_item->>'purchasePrice')::numeric, 0), v_prod.purchase_price, 0) * v_qty;
        if v_sid is not null and v_sid <> '' and v_sid <> 'own' and v_ptotal > 0 then
          update public.suppliers set total_bill = coalesce(total_bill, 0) + v_ptotal where id = v_sid;
        end if;
      end loop;
      v_sup_billed := true;
    end if;

  elsif p_new_status = 'cancelled' then
    if v_stock_ded then
      for v_item in select value from jsonb_array_elements(coalesce(v_o.items, '[]'::jsonb)) loop
        v_qty := coalesce(nullif(v_item->>'qty', '')::integer, 1);
        if v_qty < 1 then raise exception 'অর্ডারের পণ্যের পরিমাণ সঠিক নয়'; end if;
        v_sz := coalesce(v_item->>'selectedSize', '');
        v_cl := coalesce(v_item->>'selectedColor', '');

        select * into v_prod from public.products where id = (v_item->>'id') for update;
        if not found then
          raise exception 'অর্ডারের একটি পণ্য পাওয়া যাচ্ছে না; স্টক নিরাপদে ফেরত দেওয়া যায়নি';
        end if;

        v_vs := v_prod.variant_stock;
        if v_vs is not null and jsonb_typeof(v_vs) = 'object' and v_vs <> '{}'::jsonb then
          v_vk := coalesce(
            case when v_vs ? (v_sz || '|' || v_cl) then (v_sz || '|' || v_cl) end,
            case when v_vs ? (v_sz || '|') then (v_sz || '|') end,
            case when v_vs ? ('|' || v_cl) then ('|' || v_cl) end,
            case when v_vs ? '|' then '|' end
          );
          if v_vk is null then
            raise exception '% এর অর্ডারকৃত ভ্যারিয়েন্ট আর পাওয়া যাচ্ছে না; স্টক ফেরত দেওয়া যায়নি', v_prod.title;
          end if;
          v_vs := jsonb_set(v_vs, array[v_vk], to_jsonb(coalesce((v_vs->>v_vk)::integer, 0) + v_qty));
        end if;

        update public.products
        set stock = coalesce(stock, 0) + v_qty, variant_stock = v_vs
        where id = v_prod.id;
      end loop;
      v_stock_ded := false;
    end if;

    if v_sup_billed then
      for v_item in select value from jsonb_array_elements(coalesce(v_o.items, '[]'::jsonb)) loop
        v_qty := greatest(1, coalesce(nullif(v_item->>'qty', '')::integer, 1));
        select * into v_prod from public.products where id = (v_item->>'id');
        v_sid := coalesce(nullif(v_item->>'supplierId', ''), v_prod.supplier_id);
        v_ptotal := coalesce(nullif((v_item->>'purchasePrice')::numeric, 0), v_prod.purchase_price, 0) * v_qty;
        if v_sid is not null and v_sid <> '' and v_sid <> 'own' and v_ptotal > 0 then
          update public.suppliers set total_bill = greatest(0, coalesce(total_bill, 0) - v_ptotal) where id = v_sid;
        end if;
      end loop;
      v_sup_billed := false;
    end if;
  end if;

  update public.orders
  set status = p_new_status,
      stock_deducted = v_stock_ded,
      supplier_billed = v_sup_billed,
      status_history = coalesce(status_history, '[]'::jsonb)
        || jsonb_build_array(jsonb_build_object('status', p_new_status, 'at', now(), 'by', 'admin'))
  where id = p_order_id;
end;
$function$;

create or replace function public.place_order_with_guest_token(
  p_customer_name text, p_phone text, p_address text, p_notes text,
  p_delivery_zone text, p_delivery_charge numeric, p_tax numeric,
  p_payment_method text, p_trx_id text, p_coupon_code text, p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_order_id text;
  v_token text;
  v_order public.orders%rowtype;
begin
  v_order_id := public.place_order_atomic(
    p_customer_name, p_phone, p_address, p_notes, p_delivery_zone,
    p_delivery_charge, p_tax, p_payment_method, p_trx_id, p_coupon_code, p_items
  );

  if coalesce(auth.uid()::text, 'guest') = 'guest' then
    v_token := encode(extensions.gen_random_bytes(32), 'hex');
    insert into public.guest_order_access (order_id, token_hash)
    values (v_order_id, encode(extensions.digest(v_token, 'sha256'), 'hex'));
  end if;

  select * into v_order from public.orders where id = v_order_id;

  return jsonb_build_object(
    'order_id', v_order_id,
    'access_token', v_token,
    'total_amount', v_order.total_amount,
    'payable_amount', v_order.payable_amount,
    'subtotal', v_order.subtotal,
    'discount', v_order.discount,
    'tax', v_order.tax,
    'delivery_charge', v_order.delivery_charge,
    'items', v_order.items,
    'created_at', v_order.created_at,
    'status', v_order.status
  );
end;
$function$;
