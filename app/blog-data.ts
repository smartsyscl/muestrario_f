import { database } from './db';

export type BlogPost = {
  id: string; slug: string; title: string; excerpt: string; body: string;
  published_at: Date | null; updated_at: Date; revision: number;
};

export async function publishedPosts() {
  try {
    return (await database().query<BlogPost>(
      'SELECT id, slug, title, excerpt, published_at FROM public.blog_posts WHERE published_at IS NOT NULL AND published_at <= now() ORDER BY published_at DESC LIMIT 50'
    )).rows;
  } catch (error) {
    if ((error as { code?: string }).code === '42P01') return [];
    throw error;
  }
}

export async function publishedPost(slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 150) return null;
  try {
    return (await database().query<BlogPost>(
      'SELECT * FROM public.blog_posts WHERE slug=$1 AND published_at IS NOT NULL AND published_at <= now()', [slug]
    )).rows[0] ?? null;
  } catch (error) {
    if ((error as { code?: string }).code === '42P01') return null;
    throw error;
  }
}

export function blogDate(date: Date | null) {
  return date ? new Intl.DateTimeFormat('es-CL', { dateStyle: 'long', timeZone: 'America/Santiago' }).format(date) : '';
}
