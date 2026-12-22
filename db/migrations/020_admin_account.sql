BEGIN;
CREATE TABLE public.admin_account (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  password_hash text,
  avatar_webp bytea CHECK (octet_length(avatar_webp) <= 131072),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.admin_account(singleton) VALUES (true);
ALTER TABLE public.admin_email_challenges ADD COLUMN purpose text NOT NULL DEFAULT 'login'
  CHECK (purpose IN ('login','reset'));
COMMIT;
