BEGIN;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS item_clp integer,
  ADD COLUMN IF NOT EXISTS shipping_clp integer,
  ADD COLUMN IF NOT EXISTS quote_confirmed_at timestamptz;

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_status_check CHECK (
  (status = 'quote_requested' AND item_clp IS NULL AND shipping_clp IS NULL AND quote_confirmed_at IS NULL)
  OR (
    status = 'quote_ready'
    AND item_clp IS NOT NULL AND item_clp BETWEEN 1 AND 100000000
    AND shipping_clp IS NOT NULL AND shipping_clp BETWEEN 0 AND 100000000
    AND quote_confirmed_at IS NOT NULL
  )
);

COMMIT;
