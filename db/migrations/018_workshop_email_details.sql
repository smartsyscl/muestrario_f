BEGIN;
CREATE OR REPLACE FUNCTION public.queue_workshop_notification() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE address text;
BEGIN
  IF NEW.order_source <> 'online' THEN RETURN NEW; END IF;
  SELECT recipient INTO address FROM public.workshop_notification_settings WHERE singleton AND enabled;
  IF address IS NOT NULL THEN
    INSERT INTO public.transactional_emails(order_id,event_key,recipient,template,data)
    VALUES (NEW.id,NEW.id::text || ':workshop-new',address,'workshop_new',
      jsonb_build_object('folio',NEW.order_number,'customer_name',NEW.customer_name,
        'customer_email',NEW.customer_email,'customer_phone',NEW.customer_phone,
        'created',to_char(NEW.created_at AT TIME ZONE 'America/Santiago','DD/MM/YYYY HH24:MI'),
        'lamp',NEW.lamp_variant,'requested_size',NEW.requested_size,'tones',NEW.tones,
        'delivery_info',NEW.delivery,'paid',coalesce(NEW.deposit_clp,0)+NEW.balance_received))
      ON CONFLICT(event_key) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
COMMIT;
