import Catalog from './catalog';
import data from './colores.json';

import { mpEnabled } from './mercadopago';
import { connection } from 'next/server';

export default async function Page() {
  await connection();
  return <Catalog paymentsEnabled={mpEnabled()} colors={data.colores} />;
}
