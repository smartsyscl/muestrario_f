BEGIN;

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS lamp_variant jsonb;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS requested_size text
  CHECK (requested_size IS NULL OR length(requested_size) BETWEEN 1 AND 300);

COMMIT;
