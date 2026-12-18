BEGIN;
CREATE TABLE public.order_payment_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id),
  purpose text NOT NULL CHECK (purpose IN ('balance','full')),
  token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  amount integer NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','pending','paid','review','void')),
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
CREATE UNIQUE INDEX one_active_order_payment_intent ON public.order_payment_intents(order_id,purpose)
  WHERE status IN ('open','pending','review');
CREATE TABLE public.order_payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intent_id uuid NOT NULL REFERENCES public.order_payment_intents(id),
  mp_order_id text UNIQUE,
  checkout_url text,
  status text NOT NULL DEFAULT 'creating'
    CHECK (status IN ('creating','created','pending','rejected','approved','review')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_active_order_payment_attempt ON public.order_payment_attempts(intent_id)
  WHERE status IN ('creating','created','pending','review');
CREATE TABLE public.order_payment_alerts (
  attempt_id uuid PRIMARY KEY REFERENCES public.order_payment_attempts(id),
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

CREATE FUNCTION public.guard_balance_order_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.item_clp,NEW.shipping_clp,NEW.adjustment_clp,NEW.balance_received)
      IS DISTINCT FROM (OLD.item_clp,OLD.shipping_clp,OLD.adjustment_clp,OLD.balance_received)
    AND (EXISTS (SELECT 1 FROM public.order_payment_intents i
      JOIN public.order_payment_attempts a ON a.intent_id=i.id
      WHERE i.order_id=NEW.id AND a.status IN ('creating','created','pending','review'))
      OR EXISTS (SELECT 1 FROM public.order_payment_alerts x JOIN public.order_payment_attempts a ON a.id=x.attempt_id
        JOIN public.order_payment_intents i ON i.id=a.intent_id WHERE i.order_id=NEW.id AND x.reviewed_at IS NULL)) THEN
    RAISE EXCEPTION 'Hay un pago de saldo activo o en revisión';
  END IF;
  IF NEW.production_stage='delivered' AND OLD.production_stage IS DISTINCT FROM NEW.production_stage AND
    (NEW.item_clp+NEW.shipping_clp+NEW.adjustment_clp > coalesce(NEW.deposit_clp,0)+NEW.balance_received
      OR EXISTS (SELECT 1 FROM public.order_payment_intents i
        WHERE i.order_id=NEW.id AND i.status IN ('pending','review'))
      OR EXISTS (SELECT 1 FROM public.order_payment_alerts x JOIN public.order_payment_attempts a ON a.id=x.attempt_id
        JOIN public.order_payment_intents i ON i.id=a.intent_id WHERE i.order_id=NEW.id AND x.reviewed_at IS NULL)) THEN
    RAISE EXCEPTION 'El pedido tiene saldo pendiente o en revisión';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_balance_order_update BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.guard_balance_order_update();

-- Call while the order row is locked by the caller or its UPDATE trigger.
CREATE FUNCTION public.issue_balance_intent(target uuid) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE o public.orders%ROWTYPE; result uuid; current_status text; due integer;
BEGIN
  SELECT * INTO o FROM public.orders WHERE id=target FOR UPDATE;
  IF NOT FOUND OR o.production_stage <> 'ready' OR o.production_stage IS NULL THEN RETURN NULL; END IF;
  due := o.item_clp + o.shipping_clp + o.adjustment_clp - coalesce(o.deposit_clp,0) - o.balance_received;
  IF due IS NULL OR due <= 0 THEN RETURN NULL; END IF;
  SELECT token,status INTO result,current_status FROM public.order_payment_intents
    WHERE order_id=target AND purpose='balance' AND status IN ('open','pending','review');
  IF FOUND THEN RETURN CASE WHEN current_status='open' THEN result ELSE NULL END; END IF;
  INSERT INTO public.order_payment_intents(order_id,purpose,amount)
    VALUES(target,'balance',due) RETURNING token INTO result;
  RETURN result;
END $$;

ALTER TABLE public.transactional_emails
  DROP CONSTRAINT transactional_emails_template_version_check,
  ADD CONSTRAINT transactional_emails_template_version_check CHECK (template_version IN (1,2,3,4,5,6));
ALTER TABLE public.transactional_emails ALTER COLUMN template_version SET DEFAULT 6;

CREATE OR REPLACE FUNCTION public.queue_order_email() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE kind text; event_suffix text; payment_token uuid;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.production_stage='ready' AND
    (NEW.adjustment_clp IS DISTINCT FROM OLD.adjustment_clp OR
     NEW.item_clp IS DISTINCT FROM OLD.item_clp OR NEW.shipping_clp IS DISTINCT FROM OLD.shipping_clp) THEN
    UPDATE public.order_payment_intents SET status='void'
      WHERE order_id=NEW.id AND purpose='balance' AND status='open';
    payment_token := public.issue_balance_intent(NEW.id);
    kind := 'ready'; event_suffix := 'ready-amount-' || NEW.revision;
  ELSIF TG_OP = 'INSERT' THEN
    kind := CASE WHEN NEW.production_stage='queued' THEN 'deposit' ELSE 'received' END;
    event_suffix := CASE WHEN NEW.production_stage='queued' THEN 'queued' ELSE 'created' END;
  ELSIF OLD.production_stage IS DISTINCT FROM NEW.production_stage AND NEW.production_stage IS NOT NULL THEN
    kind := CASE NEW.production_stage WHEN 'queued' THEN 'deposit' WHEN 'making' THEN 'making'
      WHEN 'ready' THEN 'ready' WHEN 'delivered' THEN 'delivered' END;
    event_suffix := NEW.production_stage;
    IF kind='ready' THEN payment_token := public.issue_balance_intent(NEW.id); END IF;
  ELSIF OLD.status='quote_requested' AND NEW.status='quote_ready' THEN
    kind := 'quote'; event_suffix := 'quote';
  ELSIF NEW.balance_received > OLD.balance_received THEN
    UPDATE public.order_payment_intents SET status='void'
      WHERE order_id=NEW.id AND purpose='balance' AND status='open';
    kind := 'balance'; event_suffix := 'balance-' || NEW.revision;
  ELSIF OLD.delivery_date IS DISTINCT FROM NEW.delivery_date AND NEW.production_stage IS NOT NULL THEN
    kind := 'schedule'; event_suffix := 'schedule-' || NEW.revision;
  ELSE RETURN NEW;
  END IF;
  IF kind IS NOT NULL AND NEW.customer_email IS NOT NULL AND btrim(NEW.customer_email) <> '' THEN
    INSERT INTO public.transactional_emails(order_id,event_key,recipient,template,data)
    VALUES(NEW.id,NEW.id::text || ':' || event_suffix,NEW.customer_email,kind,
      jsonb_build_object('folio',NEW.order_number,'delivery',NEW.delivery_date,
        'item',NEW.item_clp,'shipping',NEW.shipping_clp,'deposit',NEW.deposit_clp,
        'total',NEW.item_clp+NEW.shipping_clp+NEW.adjustment_clp,
        'deposit_due',CASE WHEN NEW.item_clp IS NOT NULL AND NEW.shipping_clp IS NOT NULL
          THEN (NEW.item_clp+CASE WHEN NEW.deposit_on_item THEN 0 ELSE NEW.shipping_clp END+1)/2 END,
        'balance_received',NEW.balance_received,'payment_token',payment_token,
        'balance',CASE WHEN NEW.item_clp IS NOT NULL AND NEW.shipping_clp IS NOT NULL THEN
          greatest(0,NEW.item_clp+NEW.shipping_clp+NEW.adjustment_clp-coalesce(NEW.deposit_clp,0)-NEW.balance_received) END))
    ON CONFLICT(event_key) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
COMMIT;
