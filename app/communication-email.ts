const escape = (value: string) => value.replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]!);

export type CommunicationData = {
  folio: string | number; subject?: string; body?: string;
  customer_name?: string; customer_email?: string | null; customer_phone?: string | null;
  created?: string; lamp?: { modelName?: string; name?: string; size?: string; items?: {
    variant: { modelName: string; name: string; size: string }; tones: { nombre: string }[];
  }[] } | null;
  requested_size?: string | null; tones?: { nombre?: string }[];
  delivery_info?: { method?: string; region?: string; commune?: string; address?: string } | null;
  paid?: number;
};

export function communicationEmail(kind: string, data: CommunicationData, orderId: string, origin: string) {
  const workshop = kind === 'workshop_new';
  const folio = 'FF-' + data.folio;
  const title = workshop ? 'Nuevo pedido en el taller' : (data.subject ?? 'Mensaje del taller');
  const body = workshop ? 'Ingresó una nueva solicitud. Revisa sus detalles en la agenda del taller.' : (data.body ?? '');
  const url = origin + '/gestion/pedidos?folio=' + encodeURIComponent(orderId);
  const delivery = data.delivery_info;
  const details: [string, string][] = workshop ? [
    ['Fecha', data.created ?? ''],
    ['Cliente', data.customer_name ?? ''],
    ['Teléfono', data.customer_phone ?? ''],
    ['Correo', data.customer_email ?? ''],
    ['Producto', data.lamp?.items ? data.lamp.items.map((item, i) =>
      `${i + 1}. ${item.variant.modelName} · ${item.variant.name} · ${item.variant.size} — ${item.tones.map(t => t.nombre).join(', ')}`).join(' / ')
      : [data.lamp?.modelName, data.lamp?.name, data.lamp?.size, data.requested_size].filter(Boolean).join(' · ')],
    ['Tonos', data.lamp?.items ? '' : (data.tones ?? []).map(t => t.nombre).filter(Boolean).join(', ')],
    ['Entrega', delivery?.method === 'pickup' ? 'Retiro en el taller' : delivery?.method === 'shipping'
      ? [delivery.address, delivery.commune, delivery.region].filter(Boolean).join(', ') : 'Por coordinar'],
    ['Monto pagado', data.paid == null ? 'Sin información' : data.paid > 0
      ? new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(data.paid) + ' CLP'
      : 'Sin pago registrado al crear el pedido']
  ].filter((entry): entry is [string, string] => Boolean(entry[1])) as [string, string][] : [];
  const detailHtml = details.map(([label, value]) => `<tr><td style="padding:8px 0;border-bottom:1px solid #e9ded9;font-size:15px;"><strong>${escape(label)}</strong><br>${escape(value)}</td></tr>`).join('');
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
${detailHtml ? `<table width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px;">${detailHtml}</table>` : ''}
${workshop ? `<p style="margin:20px 0 0;"><a href="${escape(url)}" style="display:inline-block;background:#713353;color:white;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold;">Ver pedido en el panel</a></p>` : ''}
</td></tr><tr><td style="padding:16px 24px;background:#482c32;color:#f2d3df;font-size:14px;">F de Francisca · Taller de lámparas</td></tr>
</table></td></tr></table></body></html>`;
  return { subject: title + ' · ' + folio, html,
    text: ['F de Francisca', title, 'Pedido ' + folio, '', body, ...details.map(([label, value]) => label + ': ' + value), ...(workshop ? ['', url] : [])].join('\n') };
}
