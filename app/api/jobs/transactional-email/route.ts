import { timingSafeEqual, createHash } from 'node:crypto';
import { deliverEmails } from '../../../transactional-email';

export const maxDuration = 120;
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const actual = request.headers.get('authorization') ?? '';
  const digest = (s: string) => createHash('sha256').update(s).digest();
  if (!secret || secret.length < 32 || !timingSafeEqual(digest(actual), digest('Bearer ' + secret)))
    return new Response(null, { status: 401 });
  try { return Response.json(await deliverEmails()); }
  catch { return new Response(null, { status: 503 }); }
}
