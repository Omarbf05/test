-- Adds Fulus as an alternative external price source.
-- Idempotent: safe to re-run.

ALTER TABLE price_settings
  ADD COLUMN IF NOT EXISTS fulus_api_url TEXT NOT NULL DEFAULT '';

-- The `source` column is a free-text column gated by application enum
-- (["floos", "fulus", "coingecko", "binance", "manual"]). No DB-level
-- CHECK constraint is enforced, but if one was added historically, drop
-- the stale version so "fulus" inserts succeed.
ALTER TABLE price_settings
  DROP CONSTRAINT IF EXISTS price_settings_source_check;
