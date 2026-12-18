type OrderEmail = {
  title: string;
  body: string;
  folio: string | number;
  rows: { label: string; value: string }[];
};

export function emailAssetOrigin() {
  return process.env.VERCEL_ENV === 'production'
    ? 'https://www.fdefrancisca.cl'
    : 'https://dev.fdefrancisca.cl';
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]!);
}

// Tables and inline styles keep the layout readable in common mail clients.
export function orderEmailHtml({ title, body, folio, rows }: OrderEmail) {
  const reference = escapeHtml('FF-' + folio);
  const details = rows.map(({ label, value }) => `
    <tr>
      <td style="padding:12px 0;border-bottom:1px solid #e9ded9;color:#66544d;font-size:14px;">${escapeHtml(label)}</td>
      <td align="right" style="padding:12px 0;border-bottom:1px solid #e9ded9;color:#392822;font-size:14px;font-weight:bold;">${escapeHtml(value)}</td>
    </tr>`).join('');
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#f4eeea;font-family:Arial,Helvetica,sans-serif;color:#392822;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(title)} · ${reference}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4eeea;">
    <tr><td align="center" style="padding:28px 12px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#fffcfa;border:1px solid #dfd1c9;border-radius:18px;overflow:hidden;">
        <tr><td style="padding:25px 28px;background-color:#482c32;color:#ffffff;">
          <div style="font-family:Georgia,serif;font-size:27px;line-height:1.2;">F de Francisca</div>
          <div style="margin-top:5px;color:#f2d3df;font-size:12px;letter-spacing:2px;">TALLER DE LÁMPARAS</div>
        </td></tr>
        <tr><td style="padding:28px;">
          <span style="display:inline-block;padding:6px 12px;border-radius:20px;background-color:#f4e2e9;color:#713353;font-size:12px;font-weight:bold;">PEDIDO ${reference}</span>
          <h1 style="margin:18px 0 10px;font-family:Georgia,serif;font-size:29px;line-height:1.2;font-weight:normal;color:#392822;">${escapeHtml(title)}</h1>
          <p style="margin:0 0 22px;font-size:16px;line-height:1.6;color:#59483f;">${escapeHtml(body)}</p>
          ${rows.length ? `<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
            <tr><td colspan="2" style="padding:10px 0;color:#713353;font-size:12px;font-weight:bold;letter-spacing:1px;">RESUMEN DEL PEDIDO</td></tr>
            ${details}
          </table>` : ''}
        </td></tr>
        <tr><td style="padding:18px 28px;background-color:#f6eeea;color:#66544d;font-size:12px;line-height:1.5;">
          Gracias por elegir nuestro taller.<br>F de Francisca
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

// Version 3 uses hosted PNGs and presentation tables for mail-client compatibility.
// Keep version 2 unchanged for retries using the same provider idempotency key.
export function orderEmailHtmlV3(
  { title, body, folio, rows }: OrderEmail,
  template: string,
  assetOrigin: string
) {
  const reference = escapeHtml('FF-' + folio);
  const origin = escapeHtml(assetOrigin);
  const stages = ['Solicitud', 'Abono', 'Fabricación', 'Listo', 'Entrega'];
  const current = ({ received: 0, quote: 0, deposit: 1, making: 2, ready: 3, delivered: 4 } as Record<string, number>)[template];
  const tracking = current === undefined ? '' : `
    <tr><td style="padding:0 24px 22px;">
      <h2 style="margin:0 0 12px;font-size:18px;line-height:1.3;color:#392822;">Estado del pedido</h2>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed;border-collapse:collapse;">
        <tr>${stages.map((stage, i) => `<td width="20%" align="center" valign="top" style="padding:0 2px;">
          <div style="height:4px;background-color:${i <= current ? '#a34d74' : '#e6dbd7'};font-size:1px;line-height:4px;">&nbsp;</div>
          <div style="padding-top:7px;font-size:11px;line-height:1.3;color:${i <= current ? '#713353' : '#665d54'};font-weight:${i === current ? 'bold' : 'normal'};">${stage}</div>
        </td>`).join('')}</tr>
      </table>
      <p style="margin:10px 0 0;font-size:13px;color:#66544d;">Etapa actual: <strong style="color:#713353;">${stages[current]}</strong></p>
    </td></tr>`;
  const details = rows.map(({ label, value }) => `<tr>
    <td style="padding:10px 0;border-bottom:1px solid #e9ded9;font-size:14px;line-height:1.4;color:#66544d;">${escapeHtml(label)}</td>
    <td align="right" style="padding:10px 0;border-bottom:1px solid #e9ded9;font-size:14px;line-height:1.4;color:#392822;font-weight:bold;">${escapeHtml(value)}</td>
  </tr>`).join('');
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#f4eeea;font-family:Arial,Helvetica,sans-serif;color:#392822;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(title)} · Pedido ${reference}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4eeea;">
    <tr><td align="center" style="padding:16px 8px;">
      <!--[if mso]><table role="presentation" width="560" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#fffcfa;border:1px solid #dfd1c9;border-collapse:separate;border-radius:14px;overflow:hidden;">
        <tr><td align="center" style="padding:16px 24px;background-color:#fffcfa;">
          <table role="presentation" align="center" cellspacing="0" cellpadding="0"><tr>
            <td width="44" valign="middle"><img src="${origin}/img/email-logo.png" width="40" height="40" alt="" style="display:block;border:0;border-radius:6px;"></td>
            <td valign="middle" style="padding-left:10px;color:#482c32;">
              <div style="font-family:Georgia,serif;font-size:23px;line-height:1.2;">F de Francisca</div>
              <div style="font-size:11px;letter-spacing:1.5px;line-height:1.4;color:#713353;">TALLER DE LÁMPARAS</div>
            </td>
          </tr></table>
        </td></tr>
        <tr><td><img src="${origin}/img/email-lamp.png" width="560" alt="Ilustración de una lámpara del taller" style="display:block;width:100%;max-width:560px;height:auto;border:0;"></td></tr>
        <tr><td style="padding:22px 24px 18px;">
          <div style="font-size:12px;letter-spacing:1px;font-weight:bold;color:#713353;">PEDIDO ${reference}</div>
          <h1 style="margin:8px 0 10px;font-family:Georgia,serif;font-size:29px;line-height:1.2;font-weight:normal;color:#392822;">${escapeHtml(title)}</h1>
          <p style="margin:0;font-size:16px;line-height:1.55;color:#59483f;">${escapeHtml(body)}</p>
        </td></tr>
        ${tracking}
        ${rows.length ? `<tr><td style="padding:0 24px 22px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f6eeea;border:1px solid #e9ded9;border-radius:10px;">
            <tr><td style="padding:16px;">
              <h2 style="margin:0 0 4px;font-size:18px;line-height:1.3;color:#392822;">Resumen del pedido</h2>
              <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">${details}</table>
            </td></tr>
          </table>
        </td></tr>` : ''}
        <tr><td style="padding:18px 24px;background-color:#482c32;color:#f2d3df;font-size:13px;line-height:1.5;">
          Gracias por elegir F de Francisca.<br>Con cariño, el equipo del taller.
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body></html>`;
}

// Preserve V3 for retries that already used its payload.
export function orderEmailHtmlV4(
  order: OrderEmail, template: string, assetOrigin: string
) {
  return orderEmailHtmlV3(order, template, assetOrigin)
    .replace('/img/email-lamp.png', '/img/email-workshop-photo.jpg')
    .replace('Ilustración de una lámpara del taller', 'Detalle de una lámpara tejida del taller');
}
