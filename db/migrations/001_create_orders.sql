BEGIN;

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY,
  idempotency_key uuid NOT NULL UNIQUE,
  request_hash text NOT NULL CHECK (length(request_hash) = 64),
  customer_name text NOT NULL CHECK (length(customer_name) BETWEEN 1 AND 100),
  customer_email text NOT NULL CHECK (length(customer_email) BETWEEN 1 AND 254),
  customer_phone text NOT NULL CHECK (customer_phone ~ '^\+569[0-9]{8}$'),
  tones jsonb NOT NULL CHECK (jsonb_typeof(tones) = 'array' AND jsonb_array_length(tones) BETWEEN 1 AND 12),
  pattern text NOT NULL CHECK (pattern IN ('solid', 'vertical-stripes')),
  status text NOT NULL DEFAULT 'quote_requested' CHECK (status = 'quote_requested'),
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMIT;
