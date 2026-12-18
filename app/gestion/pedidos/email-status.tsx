import { database } from '../../db';
import { retryEmailQueue } from './actions';

const results: Record<string, string> = {
  config: 'Revisa la configuración de correo en Vercel.',
  enviado: 'Resend aceptó el envío.',
  espera: 'No hay mensajes disponibles para enviar ahora. Los reintentos esperan cinco minutos.',
  processing: 'No se pudo preparar el mensaje.',
  network: 'No se pudo conectar con Resend.',
  response: 'Resend devolvió una respuesta inesperada.',
  database: 'No se pudo registrar el envío en Neon.',
  error: 'No se pudo procesar la cola.',
};

export async function EmailStatus({ status }: { status?: string }) {
  if (process.env.TRANSACTIONAL_EMAIL_ENABLED !== 'true') return status ? <p role="status">{results.config}</p> : null;
  const message = status && (/^resend_http_(\d{3})$/.test(status)
    ? 'Resend rechazó la solicitud con código HTTP ' + status.slice(-3) + '.'
    : results[status]);
  try {
    const { rows: [counts] } = await database().query<{ review: string; delayed: string }>(
      `SELECT count(*) FILTER (WHERE needs_review) AS review,
        count(*) FILTER (WHERE NOT needs_review AND created_at >= $1::timestamptz
          AND created_at < now()-interval '15 minutes') AS delayed
        FROM public.transactional_emails WHERE sent_at IS NULL`,
      [process.env.EMAIL_SEND_AFTER]);
    return <section className="analytics-card" role="status">
      <h2>Correos del taller</h2>
      {message && <p>{message}</p>}
      {(Number(counts.review) > 0 || Number(counts.delayed) > 0) &&
        <p>{counts.review} requieren revisión · {counts.delayed} pendientes con demora.</p>}
      <details open={!!message || Number(counts.review) > 0 || Number(counts.delayed) > 0}>
        <summary>Diagnóstico y reintento</summary>
        <form action={retryEmailQueue}><button className="btn">Procesar correos pendientes</button></form>
      </details>
    </section>;
  } catch {
    return <p role="alert">No se pudo consultar la cola de correos. Revisa su configuración.</p>;
  }
}
