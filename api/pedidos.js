const nodemailer = require('nodemailer');
const { colores } = require('../colores.json');

const inbox = 'contacto.fdefrancisca@gmail.com';
const available = new Map(colores.filter(tone => tone.disponible).map(tone => [tone.codigo, tone]));
const requests = new Map();
const windowMs = 60_000;
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;

module.exports = async function pedidos(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método no permitido.' });
  }
  if (req.headers['sec-fetch-site'] === 'cross-site' ||
      req.headers['content-type']?.split(';')[0] !== 'application/json') {
    return res.status(400).json({ error: 'Solicitud inválida.' });
  }

  const { name, email, phone, codes } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim() || name.length > 100 || /[\r\n]/.test(name) ||
      typeof email !== 'string' || email.length > 254 || email !== email.trim() || !emailPattern.test(email) ||
      typeof phone !== 'string' || !/^\+569[0-9]{8}$/.test(phone) ||
      !Array.isArray(codes) || !codes.length || codes.length > 12 ||
      new Set(codes).size !== codes.length || !codes.every(code => available.has(code))) {
    return res.status(400).json({ error: 'Revisa el nombre, el correo, el celular y los tonos seleccionados.' });
  }

  const password = process.env.GMAIL_APP_PASSWORD;
  if (!password) {
    return res.status(503).json({ error: 'El envío está temporalmente indisponible. Puedes copiar la lista y volver a intentar.' });
  }

  const now = Date.now();
  for (const [key, entry] of requests) {
    if (entry.until <= now) requests.delete(key);
  }
  const ip = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress).split(',')[0].trim();
  if ((!requests.has(ip) && requests.size >= 1000) || (requests.get(ip)?.count ?? 0) >= 3) {
    res.setHeader('Retry-After', '60');
    return res.status(429).json({ error: 'Espera un minuto antes de volver a enviar.' });
  }
  const entry = requests.get(ip) ?? { count: 0, until: now + windowMs };
  entry.count++;
  requests.set(ip, entry);

  const transport = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: inbox, pass: password },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 15000
  });
  const tones = codes.map(code => available.get(code));
  const text = [
    'Nuevo pedido del muestrario',
    '',
    `Nombre: ${name.trim()}`,
    `Correo: ${email}`,
    `Celular: ${phone}`,
    `Patrón: ${tones.length === 1 ? 'Un tono' : 'Franjas verticales'}`,
    '',
    ...tones.map(tone => `• ${tone.linea} ${tone.nombre} (${tone.codigo}) · ${tone.hex}`)
  ].join('\n');

  try {
    await transport.sendMail({ from: inbox, to: inbox, replyTo: { address: email, name: '' }, subject: 'Pedido de tonos Cotton', text });
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Gmail SMTP:', error.code ?? 'UNKNOWN');
    return res.status(502).json({ error: 'No pudimos confirmar el envío. Tus datos siguen en el formulario.' });
  }
};
