-- =============================================================================
-- CarRental Pro — 0009 Payment enum values (Phase 6)
-- Kept in its own migration: Postgres only lets a new enum value be used once
-- the transaction that added it has committed.
--   payment_method 'other'  : cheque, mobile wallet…
--   payment_kind   'refund' : money given back on the rental itself
-- Additive only.
-- =============================================================================

alter type public.payment_method add value if not exists 'other';
alter type public.payment_kind add value if not exists 'refund';
