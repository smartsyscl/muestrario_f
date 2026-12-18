BEGIN;
ALTER TABLE public.orders ADD COLUMN order_source text NOT NULL DEFAULT 'online'
  CHECK (order_source IN ('online','manual'));

CREATE TABLE public.workshop_notification_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  enabled boolean NOT NULL DEFAULT false,
  recipient text,
  CHECK (NOT enabled OR (recipient IS NOT NULL AND length(recipient) <= 254))
);
INSERT INTO public.workshop_notification_settings(singleton) VALUES (true);

CREATE FUNCTION public.queue_workshop_notification() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE address text;
BEGIN
  IF NEW.order_source <> 'online' THEN RETURN NEW; END IF;
  SELECT recipient INTO address FROM public.workshop_notification_settings WHERE singleton AND enabled;
  IF address IS NOT NULL THEN
    INSERT INTO public.transactional_emails(order_id,event_key,recipient,template,data)
    VALUES (NEW.id,NEW.id::text || ':workshop-new',address,'workshop_new',
      jsonb_build_object('folio',NEW.order_number)) ON CONFLICT(event_key) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER queue_workshop_notification AFTER INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.queue_workshop_notification();

CREATE FUNCTION public.update_order_email_access() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.customer_email IS NOT DISTINCT FROM OLD.customer_email THEN RETURN NEW; END IF;
  PERFORM 1 FROM public.transactional_emails WHERE order_id=NEW.id
    AND template <> 'workshop_new' AND sent_at IS NULL FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.transactional_emails WHERE order_id=NEW.id
    AND template <> 'workshop_new' AND sent_at IS NULL AND lease_until > now()) THEN
    RAISE EXCEPTION 'Hay un correo en proceso. Intenta nuevamente.';
  END IF;
  PERFORM 1 FROM public.order_payment_intents WHERE order_id=NEW.id FOR UPDATE;
  DELETE FROM public.balance_access_sessions WHERE intent_id IN
    (SELECT id FROM public.order_payment_intents WHERE order_id=NEW.id);
  DELETE FROM public.balance_access_challenges WHERE intent_id IN
    (SELECT id FROM public.order_payment_intents WHERE order_id=NEW.id);
  UPDATE public.transactional_emails SET recipient=NEW.customer_email
    WHERE order_id=NEW.id AND template <> 'workshop_new' AND sent_at IS NULL
      AND attempts=0 AND lease_until IS NULL AND NEW.customer_email IS NOT NULL;
  UPDATE public.transactional_emails SET needs_review=true
    WHERE order_id=NEW.id AND template <> 'workshop_new' AND sent_at IS NULL
      AND (attempts>0 OR NEW.customer_email IS NULL);
  RETURN NEW;
END $$;
CREATE TRIGGER update_order_email_access AFTER UPDATE OF customer_email ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.update_order_email_access();
COMMIT;
