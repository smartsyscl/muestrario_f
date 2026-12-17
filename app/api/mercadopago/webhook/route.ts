import { mpEnabled, validNotification } from '../../../mercadopago';
import { reconcilePayment } from '../../../reconcile-payment';

export async function POST(req: Request) {
  if (!mpEnabled()) return new Response(null,{status:503});
  const id = new URL(req.url).searchParams.get('data.id')?.toUpperCase() ?? '';
  if (!validNotification(id,req.headers.get('x-request-id') ?? '',req.headers.get('x-signature') ?? '',process.env.MP_WEBHOOK_SECRET!)) return new Response(null,{status:401});
  try {
    return new Response(null, { status: await reconcilePayment(id, undefined, 'webhook') });
  } catch {
    return new Response(null, { status: 503 });
  }
}
