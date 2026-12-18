type OrderEmail = {
  title: string;
  body: string;
  folio: string | number;
  rows: { label: string; value: string }[];
};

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
