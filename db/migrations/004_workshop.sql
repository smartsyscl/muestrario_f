BEGIN;
ALTER TABLE public.orders
  ADD COLUMN order_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  ADD COLUMN instagram text,
  ADD COLUMN production_stage text CHECK (production_stage IN ('making','ready','delivered')),
  ADD COLUMN deposited_on date,
  ADD COLUMN deposit_clp integer,
  ADD COLUMN delivery_date date,
  ADD COLUMN color_deadline date,
  ADD COLUMN adjustment_clp integer NOT NULL DEFAULT 0,
  ADD COLUMN balance_received integer NOT NULL DEFAULT 0,
  ADD COLUMN history jsonb NOT NULL DEFAULT '[]',
  ADD COLUMN revision integer NOT NULL DEFAULT 0,
  ADD CONSTRAINT workshop_dates CHECK (
    (production_stage IS NULL AND deposited_on IS NULL AND deposit_clp IS NULL AND delivery_date IS NULL AND color_deadline IS NULL)
    OR (production_stage IS NOT NULL AND status='quote_ready' AND deposited_on IS NOT NULL AND deposit_clp IS NOT NULL AND delivery_date IS NOT NULL AND color_deadline IS NOT NULL AND delivery_date >= deposited_on AND color_deadline <= delivery_date - 7)
  );
CREATE INDEX orders_delivery ON public.orders(delivery_date) WHERE production_stage IS NOT NULL;
CREATE INDEX orders_recent ON public.orders(created_at DESC);
COMMIT;
