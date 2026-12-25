-- Never return supplier purchase costs or internal supplier IDs in the public checkout response.
-- The order row retains these fields for admin accounting; only the API payload is sanitized.

create or replace function public.place_order_with_guest_token(
  p_customer_name text,
  p_phone text,
  p_address text,
  p_notes text,
  p_delivery_zone text,
  p_delivery_charge numeric,
  p_tax numeric,
  p_payment_method text,
  p_trx_id text,
  p_coupon_code text,
  p_items jsonb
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
  v_public_items jsonb;
begin
  v_order_id := public.place_order_atomic(
    p_customer_name,
    p_phone,
    p_address,
    p_notes,
    p_delivery_zone,
    p_delivery_charge,
    p_tax,
    p_payment_method,
    p_trx_id,
    p_coupon_code,
    p_items
  );

  if coalesce(auth.uid()::text, 'guest') = 'guest' then
    v_token := encode(extensions.gen_random_bytes(32), 'hex');
    insert into public.guest_order_access (order_id, token_hash)
    values (v_order_id, encode(extensions.digest(v_token, 'sha256'), 'hex'));
  end if;

  select * into v_order
  from public.orders
  where id = v_order_id;

  select coalesce(
    jsonb_agg(item - 'purchasePrice' - 'supplierId' - 'purchase_price' - 'supplier_id'),
    '[]'::jsonb
  )
  into v_public_items
  from jsonb_array_elements(coalesce(v_order.items, '[]'::jsonb)) as x(item);

  return jsonb_build_object(
    'order_id', v_order_id,
    'access_token', v_token,
    'total_amount', v_order.total_amount,
    'payable_amount', v_order.payable_amount,
    'subtotal', v_order.subtotal,
    'discount', v_order.discount,
    'tax', v_order.tax,
    'delivery_charge', v_order.delivery_charge,
    'items', v_public_items,
    'created_at', v_order.created_at,
    'status', v_order.status
  );
end;
$function$;
