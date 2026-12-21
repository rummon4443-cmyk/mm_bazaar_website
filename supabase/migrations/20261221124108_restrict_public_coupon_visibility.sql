drop policy if exists public_read_coupons on public.coupons;

create policy public_read_coupons
on public.coupons
for select
to anon, authenticated
using (
  coalesce(is_active, false) = true
  and (expires_at is null or expires_at > now())
  and (
    usage_limit is null
    or usage_limit <= 0
    or coalesce(used_count, 0) < usage_limit
  )
);
