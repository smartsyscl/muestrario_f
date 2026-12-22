import { orderEmailV6 } from './email-v6.ts';
import type { EmailData } from './email-v5.ts';

const escape = (s: string) => s.replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]!);

export function orderEmailV7(kind: string, data: EmailData, origin: string) {
  const email = orderEmailV6(kind, data, origin);
  if (!data.product_count || data.product_count < 2) return email;
  const replacements = [
    ['Empezamos a fabricar tu lámpara', 'Empezamos a fabricar tus lámparas'],
    ['Tu lámpara ya está en fabricación', 'Tus lámparas ya están en fabricación'],
    ['Tu lámpara está lista', 'Tus lámparas están listas'],
    ['disfrutes tu lámpara', 'disfrutes tus lámparas']
  ];
  const pluralize = (value: string) => replacements.reduce((text, [from, to]) => text.replaceAll(from, to), value);
  let html = pluralize(email.html);
  let text = pluralize(email.text);
  if (data.products && (kind === 'received' || kind === 'deposit')) {
    const lines = data.products.map((p, i) =>
      `${i + 1}. ${p.variant.modelName} · ${p.variant.name} — ${p.tones.map(t => t.nombre).join(', ')}`);
    const section = `<tr><td style="padding:0 24px 20px;font-family:Arial,sans-serif;color:#392822;">
      <strong>Tu selección</strong>${lines.map(line => `<p style="margin:8px 0;font-size:14px;">${escape(line)}</p>`).join('')}
      </td></tr>`;
    html = html.replace('<tr><td style="padding:18px 24px;background-color:#482c32;', section + '<tr><td style="padding:18px 24px;background-color:#482c32;');
    text += '\n\nTu selección\n' + lines.join('\n');
  }
  return { ...email, subject: pluralize(email.subject), html, text };
}
