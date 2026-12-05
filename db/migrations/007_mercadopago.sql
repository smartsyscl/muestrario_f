BEGIN;
CREATE TABLE public.deposit_checkouts (
  id uuid PRIMARY KEY,
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id),
  amount integer NOT NULL CHECK (amount > 0),
  checkout_url text
);
CREATE TABLE public.mp_payments (
  payment_id text PRIMARY KEY,
  checkout_id uuid NOT NULL REFERENCES public.deposit_checkouts(id),
  status text NOT NULL,
  approved_at timestamptz,
  applied boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX one_applied_deposit ON public.mp_payments(checkout_id) WHERE applied;
COMMIT;
