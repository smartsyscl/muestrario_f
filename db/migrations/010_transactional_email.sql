BEGIN;
CREATE TABLE public.transactional_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id),
  event_key text NOT NULL UNIQUE,
  recipient text NOT NULL,
  template text NOT NULL,
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  first_attempt_at timestamptz,
  lease_until timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  provider_id text,
  needs_review boolean NOT NULL DEFAULT false
);
CREATE INDEX transactional_emails_pending ON public.transactional_emails(next_attempt_at)
  WHERE sent_at IS NULL AND NOT needs_review;

CREATE FUNCTION public.queue_order_email() RETURNS trigger LANGUAGE plpgsql AS $$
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
  ELSIF OLD.delivery_date IS DISTINCT FROM NEW.delivery_date AND NEW.production_stage IS NOT NULL THEN
    kind := 'schedule';
    event_suffix := 'schedule-' || NEW.revision;
  ELSE RETURN NEW;
  END IF;
  IF kind IS NOT NULL THEN
    INSERT INTO public.transactional_emails(order_id,event_key,recipient,template,data)
    VALUES(NEW.id, NEW.id::text || ':' || event_suffix, NEW.customer_email, kind,
      jsonb_build_object('folio',NEW.order_number,'delivery',NEW.delivery_date,
        'item',NEW.item_clp,'shipping',NEW.shipping_clp,'deposit',NEW.deposit_clp,
        'balance',NEW.item_clp + NEW.shipping_clp + NEW.adjustment_clp
          - coalesce(NEW.deposit_clp,0) - NEW.balance_received))
    ON CONFLICT(event_key) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER queue_order_email AFTER INSERT OR UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.queue_order_email();
COMMIT;
