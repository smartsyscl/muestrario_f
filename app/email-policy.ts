export function customerDeliveryEnabled() {
  return process.env.VERCEL_ENV === 'production' || process.env.EMAIL_DELIVERY_MODE === 'customer';
}

export function validEmail(value: string | undefined): value is string {
  return !!value && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function namedSender(configured: string | undefined, name: string) {
  const raw = configured?.trim() ?? '';
  const address = /<([^<>]+)>$/.exec(raw)?.[1]?.trim() ?? raw;
  if (!validEmail(address) || /[\r\n]/.test(raw) || /[<>\r\n]/.test(name)) throw new Error('Remitente inválido');
  return name + ' <' + address + '>';
}

export function previewAllowedAddresses(): string[] {
  if (process.env.VERCEL_ENV === 'production' || process.env.EMAIL_DELIVERY_MODE !== 'allowlist') return [];
  const addresses = (process.env.EMAIL_ALLOWED_TO ?? '').split(',').map(s => s.trim().toLowerCase());
  return addresses.length && addresses.every(validEmail) ? [...new Set(addresses)] : [];
}

export function previewRecipientAllowed(address: string) {
  return previewAllowedAddresses().includes(address.trim().toLowerCase());
}
