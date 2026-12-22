import { redirect } from 'next/navigation';
import CheckoutForm from '../quote-dialog';
import colors from '../colores.json';
import { variants } from '../lamparas';
import { mpEnabled, mpMode } from '../mercadopago';
import { shippingEnabled } from '../delivery';
import { resolveCart } from '../cart';

export const metadata = { title: 'Finalizar pedido · F de Francisca' };

export default async function CheckoutPage({ searchParams }: {
  searchParams: Promise<{ modelo?: string | string[]; tonos?: string | string[]; items?: string | string[] }>;
}) {
  const { modelo, tonos, items } = await searchParams;
  if (items !== undefined) {
    let products = null;
    if (typeof items === 'string' && items.length <= 2500) {
      try { products = resolveCart(JSON.parse(items)); } catch { /* invalid cart */ }
    }
    if (!products) redirect('/muestrario');
    const first = products[0];
    return <CheckoutForm paymentsEnabled={mpEnabled()} sandbox={mpMode() === 'sandbox'} shippingAvailable={shippingEnabled()}
      variantId={first.variant.id} tones={first.tones} products={products} />;
  }
  if (typeof modelo !== 'string' || typeof tonos !== 'string' ||
      (modelo !== 'custom' && !variants.some(item => item.id === modelo))) redirect('/muestrario');
  const codes = tonos.split(',');
  if (!codes.length || codes.length > 12 || new Set(codes).size !== codes.length) redirect('/muestrario');
  const selected = codes.map(code => colors.colores.find(tone => tone.codigo === code && tone.disponible));
  if (selected.some(tone => !tone)) redirect('/muestrario');
  return <CheckoutForm paymentsEnabled={mpEnabled()} sandbox={mpMode() === 'sandbox'} shippingAvailable={shippingEnabled()}
    variantId={modelo} tones={selected.filter((tone): tone is NonNullable<typeof tone> => !!tone)} />;
}
