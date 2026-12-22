import { database } from '../../db';
import { retryEmailQueue } from './actions';
import { customerDeliveryEnabled } from '../../email-policy';

export async function EmailStatus({ status }: { status?: string }) {
  if (process.env.TRANSACTIONAL_EMAIL_ENABLED !== 'true') return null;
  const messages: Record<string, string> = {
    config: 'Revisa la configuración de correo en Vercel.',
    enviado: 'Resend aceptó el envío.',
    espera: 'No hay mensajes disponibles. Los reintentos esperan cinco minutos.',
    network: 'No se pudo conectar con Resend.',
    processing: 'No se pudo preparar el mensaje.',
    response: 'Resend devolvió una respuesta inesperada.',
    database: 'No se pudo registrar el envío en Neon.',
    error: 'No se pudo procesar la cola.'
  };
  const message = status && (/^resend_http_\d{3}$/.test(status)
    ? 'Resend rechazó la solicitud con código HTTP ' + status.slice(-3) + '.' : messages[status]);
  try {
    const { rows: [counts] } = await database().query<{ review: string; delayed: string; pending: string }>(
      `SELECT count(*) FILTER (WHERE needs_review) AS review,
        count(*) FILTER (WHERE NOT needs_review AND created_at >= $1::timestamptz
          AND next_attempt_at <= now() AND (lease_until IS NULL OR lease_until < now())) AS pending,
        count(*) FILTER (WHERE NOT needs_review AND created_at >= $1::timestamptz
          AND created_at < now()-interval '15 minutes') AS delayed
        FROM public.transactional_emails WHERE sent_at IS NULL`, [process.env.EMAIL_SEND_AFTER]);
    if (!message && !Number(counts.review) && !Number(counts.delayed) && !Number(counts.pending)) return null;
    return <section className="analytics-card" role="status">
      <h2>Estado de correos</h2>
      {!customerDeliveryEnabled() && <p>Modo de pruebas activo. Los mensajes para destinatarios no autorizados quedan pendientes.</p>}
      {message && <p>{message}</p>}
      {!!Number(counts.pending) && <p>{counts.pending} listos para procesar.</p>}
      {(Number(counts.review) > 0 || Number(counts.delayed) > 0) &&
        <p>{counts.review} requieren revisión · {counts.delayed} pendientes con demora.</p>}
      <form action={retryEmailQueue}><button className="btn">Procesar pendientes</button></form>
    </section>;
  } catch { return null; }
}
