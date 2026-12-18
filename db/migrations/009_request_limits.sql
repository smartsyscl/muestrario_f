BEGIN;
CREATE TABLE public.request_limits (
  bucket text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  attempts integer NOT NULL CHECK (attempts > 0)
);
CREATE INDEX request_limits_window ON public.request_limits(window_start);
CREATE TABLE public.payment_alerts (
  payment_id text NOT NULL,
  checkout_id uuid NOT NULL REFERENCES public.deposit_checkouts(id),
  status text NOT NULL,
  observed_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  PRIMARY KEY (payment_id, status)
);
COMMIT;
