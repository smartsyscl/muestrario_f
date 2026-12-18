BEGIN;
-- Preserve the original payload for messages already attempted.
ALTER TABLE public.transactional_emails
  ADD COLUMN template_version smallint NOT NULL DEFAULT 1 CHECK (template_version IN (1, 2));
ALTER TABLE public.transactional_emails ALTER COLUMN template_version SET DEFAULT 2;
COMMIT;
