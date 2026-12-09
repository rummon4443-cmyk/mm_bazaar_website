-- Restrict the lower-level order cancellation RPC.
--
-- Guest cancellation must go through cancel_guest_order_with_token(), which
-- verifies the guest access token before invoking this SECURITY DEFINER helper.
-- Direct execution of cancel_order_atomic(text) skips that token validation for
-- guest orders, so only the trusted wrapper (owned by postgres) and service_role
-- should be able to execute the lower-level function.

REVOKE EXECUTE ON FUNCTION public.cancel_order_atomic(text)
FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
  IF has_function_privilege('anon', 'public.cancel_order_atomic(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on public.cancel_order_atomic(text)';
  END IF;

  IF has_function_privilege('authenticated', 'public.cancel_order_atomic(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated still has EXECUTE on public.cancel_order_atomic(text)';
  END IF;

  IF NOT has_function_privilege('anon', 'public.cancel_guest_order_with_token(text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon lost EXECUTE on public.cancel_guest_order_with_token(text,text)';
  END IF;

  IF NOT has_function_privilege('authenticated', 'public.cancel_guest_order_with_token(text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated lost EXECUTE on public.cancel_guest_order_with_token(text,text)';
  END IF;
END;
$$;
