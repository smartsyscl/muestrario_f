export function customerDeliveryEnabled() {
  return process.env.VERCEL_ENV === 'production' || process.env.EMAIL_DELIVERY_MODE === 'customer';
}

export function validEmail(value: string | undefined): value is string {
  return !!value && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
