import { database } from '../../../../db';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    return new Response(null, { status: 404 });
  try {
    const { rows } = await database().query<{ cover_webp: Buffer | null }>(
      'SELECT cover_webp FROM public.blog_posts WHERE id=$1 AND published_at IS NOT NULL AND published_at <= now()', [id]);
    if (!rows[0]?.cover_webp) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(rows[0].cover_webp), {
      headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=0, must-revalidate', 'X-Content-Type-Options': 'nosniff' }
    });
  } catch (error) {
    if (['42P01','42703'].includes((error as { code?: string }).code ?? '')) return new Response(null, { status: 404 });
    throw error;
  }
}
