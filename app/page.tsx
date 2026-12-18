import Catalog from './catalog';
import data from './colores.json';

import { mpEnabled, mpMode } from './mercadopago';
import { shippingEnabled } from './delivery';
import { connection } from 'next/server';

export default async function Page() {
  await connection();
  return <Catalog paymentsEnabled={mpEnabled()} sandbox={mpMode() === 'sandbox'} shippingAvailable={shippingEnabled()} colors={data.colores} />;
}
