import Catalog from './catalog';
import data from './colores.json';

import { connection } from 'next/server';

export default async function Page() {
  await connection();
  return <Catalog colors={data.colores} />;
}
