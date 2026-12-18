import communes from './comunas.json';

export const deliveryFee = 6000;

// Production shipping requires the workshop to confirm this flat tariff.
export function shippingEnabled() {
  return process.env.VERCEL_ENV !== 'production' || process.env.SHIPPING_RATE_CONFIRMED === 'true';
}
export const regions = ['Arica y Parinacota', 'Tarapacá', 'Antofagasta', 'Atacama', 'Coquimbo', 'Valparaíso', 'Metropolitana de Santiago', 'O’Higgins', 'Maule', 'Ñuble', 'Biobío', 'La Araucanía', 'Los Ríos', 'Los Lagos', 'Aysén', 'Magallanes'] as const;

// División territorial CUT: github.com/knxroot/bdcut-cl
export function communesFor(region: string): string[] {
  return Object.hasOwn(communes, region) ? communes[region as keyof typeof communes] : [];
}
