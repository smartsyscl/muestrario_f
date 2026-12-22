BEGIN;
CREATE TABLE public.admin_email_challenges (
  id uuid PRIMARY KEY,
  code_digest text NOT NULL CHECK (length(code_digest)=64),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  consumed_at timestamptz
);
CREATE INDEX admin_email_challenges_created ON public.admin_email_challenges(created_at DESC);
COMMIT;
