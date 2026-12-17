export const todaySql = "(now() AT TIME ZONE 'America/Santiago')::date";

const dateFormatter = new Intl.DateTimeFormat('es-CL', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC'
});

export function displayDate(value: string) {
  return dateFormatter.format(new Date(value + 'T12:00:00Z'));
}

export function offsetDate(value: string, days: number) {
  const date = new Date(value + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function monday(value: string) {
  return offsetDate(
    value,
    -((new Date(value + 'T12:00:00Z').getUTCDay() + 6) % 7)
  );
}

export const labels: Record<string, string> = {
  quote_requested: 'Por cotizar',
  quote_ready: 'Pendiente de pago',
  review: 'Pago en revisión',
  rejected: 'Pago rechazado',
  queued: 'Por iniciar',
  making: 'En fabricación',
  ready: 'Listo para entregar',
  delivered: 'Entregado'
};
