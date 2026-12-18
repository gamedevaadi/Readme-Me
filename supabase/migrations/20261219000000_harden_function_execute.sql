-- ============================================================================
-- Chunk 7 hardening — trigger functions are not RPC endpoints
--
-- Postgres grants EXECUTE on new functions to PUBLIC by default. Trigger
-- functions must remain executable by the trigger owner only; they should never
-- be callable through PostgREST's /rpc surface by anon or signed-in users.
--
-- Idempotent and safe to re-run.
-- ============================================================================

revoke all on function public.enforce_portfolio_entitlement()
  from public, anon, authenticated;

revoke all on function public.set_portfolio_published_at()
  from public, anon, authenticated;

-- These are already revoked in the billing migration; repeat for databases
-- where that migration was applied before this hardening file.
revoke all on function public.grant_portfolio_entitlement(uuid, integer, text, text, text, text)
  from public, anon, authenticated;
revoke all on function public.complete_payment_order(uuid, text, integer)
  from public, anon, authenticated;
