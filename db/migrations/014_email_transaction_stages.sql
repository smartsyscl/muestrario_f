BEGIN;
ALTER TABLE public.transactional_emails
  DROP CONSTRAINT transactional_emails_template_version_check,
  ADD CONSTRAINT transactional_emails_template_version_check CHECK (template_version IN (1, 2, 3, 4, 5));
ALTER TABLE public.transactional_emails ALTER COLUMN template_version SET DEFAULT 5;

-- New events carry a financial snapshot. Existing queued payloads are unchanged.
CREATE OR REPLACE FUNCTION public.queue_order_email() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  kind text;
  event_suffix text;
BEGIN
  IF NEW.customer_email IS NULL OR btrim(NEW.customer_email) = '' THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    kind := CASE WHEN NEW.production_stage = 'queued' THEN 'deposit' ELSE 'received' END;
    event_suffix := CASE WHEN NEW.production_stage = 'queued' THEN 'queued' ELSE 'created' END;
  ELSIF OLD.production_stage IS DISTINCT FROM NEW.production_stage AND NEW.production_stage IS NOT NULL THEN
    kind := CASE NEW.production_stage WHEN 'queued' THEN 'deposit' WHEN 'making' THEN 'making'
      WHEN 'ready' THEN 'ready' WHEN 'delivered' THEN 'delivered' END;
    event_suffix := NEW.production_stage;
  ELSIF OLD.status = 'quote_requested' AND NEW.status = 'quote_ready' THEN
    kind := 'quote';
    event_suffix := 'quote';
  ELSIF NEW.balance_received > OLD.balance_received THEN
    kind := 'balance';
    event_suffix := 'balance-' || NEW.revision;
  ELSIF OLD.delivery_date IS DISTINCT FROM NEW.delivery_date AND NEW.production_stage IS NOT NULL THEN
    kind := 'schedule';
    event_suffix := 'schedule-' || NEW.revision;
  ELSE RETURN NEW;
  END IF;
  IF kind IS NOT NULL THEN
    INSERT INTO public.transactional_emails(order_id,event_key,recipient,template,data)
    VALUES(NEW.id, NEW.id::text || ':' || event_suffix, NEW.customer_email, kind,
      jsonb_build_object(
        'folio',NEW.order_number,'delivery',NEW.delivery_date,
        'item',NEW.item_clp,'shipping',NEW.shipping_clp,'deposit',NEW.deposit_clp,
        'total',NEW.item_clp + NEW.shipping_clp + NEW.adjustment_clp,
        'deposit_due',CASE WHEN NEW.item_clp IS NOT NULL AND NEW.shipping_clp IS NOT NULL
          THEN (NEW.item_clp + CASE WHEN NEW.deposit_on_item THEN 0 ELSE NEW.shipping_clp END + 1)/2 END,
        'balance_received',NEW.balance_received,
        'balance',CASE WHEN NEW.item_clp IS NOT NULL AND NEW.shipping_clp IS NOT NULL THEN
          greatest(0,NEW.item_clp + NEW.shipping_clp + NEW.adjustment_clp
            - coalesce(NEW.deposit_clp,0) - NEW.balance_received) END
      ))
    ON CONFLICT(event_key) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
COMMIT;
