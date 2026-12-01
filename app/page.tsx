import Catalog from './catalog';
import data from './colores.json';

export default function Page() {
  return <Catalog colors={data.colores} />;
}
