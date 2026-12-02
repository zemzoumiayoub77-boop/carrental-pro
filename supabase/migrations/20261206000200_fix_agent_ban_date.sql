-- =============================================================================
-- CarRental Pro — 0014 Fix: readable ban date for retired agents
-- 0013 first set auth.users.banned_until = 'infinity' for retired agents.
-- Supabase Auth cannot parse an infinite timestamp ("Database error finding
-- users"), so use the same finite ban as the app (876000 h ≈ 100 years).
-- Idempotent; guarded for the local verification stub.
-- =============================================================================
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'auth' and table_name = 'users' and column_name = 'banned_until') then
    execute $q$update auth.users set banned_until = now() + interval '876000 hours'
                where banned_until = 'infinity'::timestamptz$q$;
  end if;
end $$;
