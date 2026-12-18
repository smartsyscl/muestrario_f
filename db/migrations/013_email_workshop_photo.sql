BEGIN;
-- Preserve the payload of earlier messages for idempotent retries.
ALTER TABLE public.transactional_emails
  DROP CONSTRAINT transactional_emails_template_version_check,
  ADD CONSTRAINT transactional_emails_template_version_check CHECK (template_version IN (1, 2, 3, 4));
ALTER TABLE public.transactional_emails ALTER COLUMN template_version SET DEFAULT 4;
COMMIT;
