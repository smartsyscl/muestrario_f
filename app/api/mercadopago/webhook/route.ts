import { mpEnabled, validNotification } from '../../../mercadopago';
import { reconcilePayment } from '../../../reconcile-payment';
import { reconcileBalancePayment } from '../../../balance-payments';
import { database } from '../../../db';

export async function POST(req: Request) {
  if (!mpEnabled()) return new Response(null,{status:503});
  const id = new URL(req.url).searchParams.get('data.id')?.toUpperCase() ?? '';
  if (!validNotification(id,req.headers.get('x-request-id') ?? '',req.headers.get('x-signature') ?? '',process.env.MP_WEBHOOK_SECRET!)) return new Response(null,{status:401});
  try {
    const knownDeposit = await database().query(`SELECT 1 FROM public.deposit_checkouts
      WHERE substring(checkout_url from 'order_id=(ORD[A-Z0-9]+)')=$1
      UNION ALL SELECT 1 FROM public.mp_payments WHERE payment_id=$1 LIMIT 1`, [id]);
    if (knownDeposit.rowCount) return new Response(null, { status: await reconcilePayment(id, undefined, 'webhook') });
    let balance: number | null;
    try { balance = await reconcileBalancePayment(id); }
    catch (error) {
      // During deployment, the initial-deposit flow can still run before 015.
      if (error instanceof Error && 'code' in error && error.code === '42P01') balance = null;
      else throw error;
    }
    return new Response(null, { status: balance ?? await reconcilePayment(id, undefined, 'webhook') });
  } catch {
    return new Response(null, { status: 503 });
  }
}
