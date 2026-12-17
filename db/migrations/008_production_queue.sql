BEGIN;
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS production_started_on date,
  DROP CONSTRAINT IF EXISTS orders_production_stage_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_production_stage_check
  CHECK (production_stage IN ('queued','making','ready','delivered'));
COMMIT;
