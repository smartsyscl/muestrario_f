export type EmailData = {
  folio: string | number;
  delivery: string | null;
  item: number | null;
  shipping: number | null;
  deposit: number | null;
  balance: number | null;
  total?: number | null;
  deposit_due?: number | null;
  balance_received?: number | null;
  payment_token?: string | null;
  product_count?: number;
  products?: { variant: { name: string; modelName: string }; tones: { nombre: string }[] }[] | null;
};

const escape = (s: string) => s.replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]!);
const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' });
const money = (n: number) => clp.format(n) + ' CLP';
const date = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = new Date(value + 'T12:00:00Z');
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat('es-CL', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  }).format(parsed);
};

export function emailContentV5(kind: string, data: EmailData) {
  let title: string;
  let body: string;
  const rows: { label: string; value: string }[] = [];
  const amount = (label: string, n: number | null | undefined) => {
    if (n != null && Number.isFinite(n) && n >= 0) rows.push({ label, value: money(n) });
  };
  const delivery = () => {
    if (data.delivery) rows.push({ label: 'Entrega acordada', value: date(data.delivery) });
  };
  switch (kind) {
    case 'received':
      title = 'Recibimos tu solicitud';
      body = 'Recibimos tu selección y el taller revisará tu solicitud. Te avisaremos por correo cuando tu pedido entre en fabricación.';
      break;
    case 'quote':
      title = 'Tu cotización está lista';
      body = 'Confirmamos el precio de tu pedido. El taller te contactará para coordinar el primer abono.';
      amount('Lámpara', data.item);
      amount('Despacho', data.shipping);
      amount('Total acordado', data.total);
      amount('Primer abono', data.deposit_due);
      break;
    case 'deposit':
      title = 'Abono confirmado';
      body = 'Registramos tu primer abono. Tu pedido está en la agenda del taller.';
      amount('Primer abono recibido', data.deposit);
      amount('Saldo pendiente', data.balance);
      delivery();
      break;
    case 'making':
      title = 'Empezamos a fabricar tu lámpara';
      body = 'Tu lámpara ya está en fabricación. Te avisaremos cuando esté lista para coordinar la entrega.';
      delivery();
      break;
    case 'ready':
      title = 'Tu lámpara está lista';
      body = data.balance != null && data.balance > 0
        ? 'Tu lámpara está lista para entregar. Para coordinar la entrega, queda pendiente el segundo y último pago. El taller te contactará para indicar cómo realizarlo.'
        : 'Tu lámpara está lista para entregar. El taller coordinará contigo la entrega.';
      if (data.balance != null && data.balance > 0) amount('Segundo pago · saldo pendiente', data.balance);
      delivery();
      break;
    case 'balance':
      title = 'Saldo final confirmado';
      body = 'Registramos el pago final de tu pedido. El taller coordinará contigo la entrega si aún está pendiente.';
      amount('Saldo final recibido', data.balance_received);
      break;
    case 'delivered':
      title = 'Tu pedido fue entregado';
      body = data.balance != null && data.balance > 0
        ? 'Registramos la entrega. El taller te contactará para coordinar el saldo que aún figura pendiente.'
        : 'Gracias por elegir F de Francisca. Esperamos que disfrutes tu lámpara.';
      if (data.balance != null && data.balance > 0) amount('Saldo pendiente', data.balance);
      break;
    case 'schedule':
      title = 'Actualizamos la fecha de entrega';
      body = 'El taller actualizó la fecha de entrega de tu pedido. Si necesitas coordinar algún detalle, contáctanos por el canal habitual.';
      delivery();
      break;
    default:
      throw new Error('Unknown email template');
  }
  return { title, body, rows };
}

export function orderEmailV5(kind: string, data: EmailData, origin: string) {
  const { title, body, rows } = emailContentV5(kind, data);
  const folio = 'FF-' + data.folio;
  const font = 'Archivo,Arial,Helvetica,sans-serif';
  const details = rows.map(row => `<tr>
    <td style="padding:10px 0;border-bottom:1px solid #e2d5cf;color:#66544d;font-size:15px;">${escape(row.label)}</td>
    <td align="right" style="padding:10px 0;border-bottom:1px solid #e2d5cf;color:#392822;font-size:15px;font-weight:bold;">${escape(row.value)}</td>
  </tr>`).join('');
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style type="text/css">
@font-face { font-family:Archivo; font-style:normal; font-weight:400 800; src:url('${escape(origin)}/fonts/archivo-latin.woff2') format('woff2'); }
</style></head>
<body style="margin:0;padding:0;background-color:#f4eeea;font-family:${font};color:#392822;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escape(title)} · ${escape(folio)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4eeea;font-family:${font};">
<tr><td align="center" style="padding:16px 8px;">
<!--[if mso]><table role="presentation" width="560" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#fffcfa;border:1px solid #dfd1c9;border-radius:14px;font-family:${font};">
<tr><td align="center" style="padding:16px 24px;">
  <table role="presentation" align="center" cellspacing="0" cellpadding="0"><tr>
    <td width="44" valign="middle"><img src="${escape(origin)}/img/email-logo.png" width="40" height="40" alt="" style="display:block;border:0;"></td>
    <td valign="middle" style="padding-left:10px;font-family:${font};color:#482c32;font-size:23px;font-weight:700;">F de Francisca<br>
      <span style="font-size:11px;letter-spacing:1px;color:#713353;">TALLER DE LÁMPARAS</span></td>
  </tr></table>
</td></tr>
<tr><td><img src="${escape(origin)}/img/email-workshop-photo.jpg" width="560" alt="Detalle de una lámpara tejida del taller" style="display:block;width:100%;max-width:560px;height:auto;border:0;"></td></tr>
<tr><td style="padding:22px 24px;font-family:${font};">
  <div style="font-size:13px;font-weight:700;color:#713353;">PEDIDO ${escape(folio)}</div>
  <h1 style="margin:8px 0 12px;font-family:${font};font-size:28px;line-height:1.2;font-weight:700;color:#392822;">${escape(title)}</h1>
  <p style="margin:0;font-family:${font};font-size:16px;line-height:1.55;color:#59483f;">${escape(body)}</p>
</td></tr>
${rows.length ? `<tr><td style="padding:0 24px 22px;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f6eeea;border:1px solid #e9ded9;border-radius:10px;font-family:${font};">
    <tr><td style="padding:16px;"><table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-family:${font};">${details}</table></td></tr>
  </table>
</td></tr>` : ''}
<tr><td style="padding:18px 24px;background-color:#482c32;color:#f2d3df;font-family:${font};font-size:14px;line-height:1.5;">
Gracias por elegir F de Francisca.<br>Con cariño, el equipo del taller.
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  return {
    subject: title + ' · ' + folio,
    text: ['F de Francisca', title, 'Pedido ' + folio, '', body, ...rows.map(r => r.label + ': ' + r.value)].join('\n'),
    html
  };
}
