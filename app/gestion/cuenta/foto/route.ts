import { authorizedAdmin } from '../../auth';
import { database } from '../../../db';

export async function GET() {
  if (!(await authorizedAdmin())) return new Response(null, { status: 401 });
  const { rows } = await database().query<{ avatar_webp: Buffer | null }>(
    'SELECT avatar_webp FROM public.admin_account WHERE singleton');
  if (!rows[0]?.avatar_webp) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(rows[0].avatar_webp), {
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
  });
}
