const escape = (value: string) => value.replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]!);

export function communicationEmail(kind: string, data: { folio: string | number; subject?: string; body?: string }, orderId: string, origin: string) {
  const workshop = kind === 'workshop_new';
  const folio = 'FF-' + data.folio;
  const title = workshop ? 'Nuevo pedido en el taller' : (data.subject ?? 'Mensaje del taller');
  const body = workshop ? 'Ingresó una nueva solicitud. Revisa sus detalles en la agenda del taller.' : (data.body ?? '');
  const url = origin + '/gestion/pedidos?folio=' + encodeURIComponent(orderId);
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:#f4eeea;font-family:Archivo,Arial,Helvetica,sans-serif;color:#392822;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:16px 8px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fffcfa;border:1px solid #dfd1c9;border-radius:14px;">
<tr><td style="padding:20px 24px;color:#482c32;font-size:22px;font-weight:bold;">
<img src="${escape(origin)}/img/email-logo.png" width="40" height="40" alt="" style="vertical-align:middle;border:0;"> F de Francisca</td></tr>
<tr><td style="padding:16px 24px 24px;border-top:1px solid #e9ded9;">
<p style="margin:0;color:#713353;font-size:13px;font-weight:bold;">PEDIDO ${escape(folio)}</p>
<h1 style="margin:8px 0 14px;font-size:26px;color:#392822;">${escape(title)}</h1>
<p style="margin:0;font-size:16px;line-height:1.55;color:#59483f;">${escape(body).replace(/\r?\n/g, '<br>')}</p>
${workshop ? `<p style="margin:20px 0 0;"><a href="${escape(url)}" style="display:inline-block;background:#713353;color:white;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold;">Abrir pedido</a></p>` : ''}
</td></tr><tr><td style="padding:16px 24px;background:#482c32;color:#f2d3df;font-size:14px;">F de Francisca · Taller de lámparas</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: title + ' · ' + folio, html,
    text: ['F de Francisca', title, 'Pedido ' + folio, '', body, ...(workshop ? ['', url] : [])].join('\n') };
}
