BEGIN;
-- Keep earlier payloads stable for provider idempotency on retries.
ALTER TABLE public.transactional_emails
  DROP CONSTRAINT transactional_emails_template_version_check,
  ADD CONSTRAINT transactional_emails_template_version_check CHECK (template_version IN (1, 2, 3));
ALTER TABLE public.transactional_emails ALTER COLUMN template_version SET DEFAULT 3;
COMMIT;
