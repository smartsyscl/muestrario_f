BEGIN;
CREATE TABLE public.balance_access_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intent_id uuid NOT NULL REFERENCES public.order_payment_intents(id),
  code_digest text NOT NULL CHECK (length(code_digest)=64),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz
);
CREATE INDEX balance_access_challenges_intent ON public.balance_access_challenges(intent_id,created_at DESC);
CREATE INDEX balance_access_challenges_expiry ON public.balance_access_challenges(expires_at);
CREATE TABLE public.balance_access_sessions (
  session_digest text PRIMARY KEY CHECK (length(session_digest)=64),
  intent_id uuid NOT NULL REFERENCES public.order_payment_intents(id),
  expires_at timestamptz NOT NULL
);
CREATE INDEX balance_access_sessions_expiry ON public.balance_access_sessions(expires_at);
COMMIT;
