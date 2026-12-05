BEGIN;
ALTER TABLE public.orders ADD COLUMN delivery jsonb,
  ADD COLUMN deposit_on_item boolean NOT NULL DEFAULT false;
ALTER TABLE public.orders ALTER COLUMN deposit_on_item SET DEFAULT true;
COMMIT;
