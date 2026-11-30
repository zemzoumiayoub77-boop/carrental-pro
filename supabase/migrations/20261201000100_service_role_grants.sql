-- =============================================================================
-- CarRental Pro — 0006 Server role table access
--
-- Hosted Supabase projects no longer grant table privileges to API roles by
-- default (found by `npm run db:smoke`). The server role (secret key) is used
-- only by reviewed server code (*.server.ts) and bypasses RLS by design, so
-- it gets full table access — now and for tables added by later migrations.
-- anon/authenticated keep their explicit, minimal grants from 0003.
-- =============================================================================

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
