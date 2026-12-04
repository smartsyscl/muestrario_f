BEGIN;
ALTER TABLE public.orders
  ALTER COLUMN customer_email DROP NOT NULL,
  ALTER COLUMN customer_phone DROP NOT NULL;
COMMIT;
