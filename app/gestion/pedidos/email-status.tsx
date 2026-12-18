import { database } from '../../db';

export async function EmailStatus() {
  if (process.env.TRANSACTIONAL_EMAIL_ENABLED !== 'true') return null;
  try {
    const { rows: [counts] } = await database().query<{ review: string; delayed: string }>(
      `SELECT count(*) FILTER (WHERE needs_review) AS review,
        count(*) FILTER (WHERE NOT needs_review AND created_at >= $1::timestamptz
          AND created_at < now()-interval '15 minutes') AS delayed
        FROM public.transactional_emails WHERE sent_at IS NULL`,
      [process.env.EMAIL_SEND_AFTER]);
    if (!Number(counts.review) && !Number(counts.delayed)) return null;
    return <section className="analytics-card" role="status">
      <h2>Correos del taller</h2>
      <p>{counts.review} requieren revisión · {counts.delayed} pendientes con demora.</p>
      <p>Revisa la cola y los registros de entrega de Resend.</p>
    </section>;
  } catch {
    return <p role="alert">No se pudo consultar la cola de correos. Revisa su configuración.</p>;
  }
}
