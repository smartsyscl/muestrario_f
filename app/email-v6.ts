import { orderEmailV5, type EmailData } from './email-v5.ts';

export function orderEmailV6(kind: string, data: EmailData, origin: string) {
  const email = orderEmailV5(kind, data, origin);
  if (kind !== 'ready' || !data.payment_token || !/^[0-9a-f-]{36}$/i.test(data.payment_token)) return email;
  const url = origin + '/pagar-saldo/' + data.payment_token;
  const oldCopy = 'El taller te contactará para indicar cómo realizarlo.';
  const newCopy = 'Puedes pagarlo de forma segura con Mercado Pago desde el botón siguiente.';
  const button = `<tr><td style="padding:0 24px 22px;font-family:Archivo,Arial,Helvetica,sans-serif;">
    <table role="presentation" cellspacing="0" cellpadding="0"><tr><td style="background-color:#713353;border-radius:10px;">
      <a href="${url}" style="display:inline-block;padding:14px 20px;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;">Pagar saldo con Mercado Pago</a>
    </td></tr></table>
  </td></tr>`;
  return {
    ...email,
    text: email.text.replace(oldCopy, newCopy) + '\n\nPagar saldo con Mercado Pago\n' + url,
    html: email.html.replace(oldCopy, newCopy)
      .replace('<tr><td style="padding:18px 24px;background-color:#482c32;', button + '\n<tr><td style="padding:18px 24px;background-color:#482c32;')
  };
}
