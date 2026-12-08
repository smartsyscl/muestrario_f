import { authorizedAdmin } from '../../auth';
import { openCheckout } from '../../../open-checkout';

export async function POST(req: Request) {
  if (!(await authorizedAdmin())) return new Response('Inicia sesión en el panel para abrir el abono (MP-SESION).', {status:403});
  return openCheckout(req, true);
}
