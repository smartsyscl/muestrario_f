import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { authorizedAdmin } from '../../auth';
import { ManualForm } from './form';
import '../workshop.css';

export default async function NewOrder() {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  return <main className="container management manual-page">
    <Link href="/gestion/pedidos?vista=pedidos">Volver a pedidos</Link>
    <h1>Crear pedido</h1>
    <ManualForm requestKey={randomUUID()} />
  </main>;
}
