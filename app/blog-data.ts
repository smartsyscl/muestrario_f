import { database } from './db';
import { blogCategories } from './blog-categories';

export type BlogPost = {
  id: string; slug: string; title: string; excerpt: string; body: string;
  published_at: Date | null; updated_at: Date; revision: number;
  category: string; featured: boolean; has_cover: boolean;
};

export async function publishedPosts() {
  try {
    return (await database().query<BlogPost>(
      `SELECT id, slug, title, excerpt, published_at, category, featured, revision,
       cover_webp IS NOT NULL AS has_cover FROM public.blog_posts
       WHERE published_at IS NOT NULL AND published_at <= now() ORDER BY published_at DESC LIMIT 200`
    )).rows;
  } catch (error) {
    if (['42P01', '42703'].includes((error as { code?: string }).code ?? '')) return [];
    throw error;
  }
}

export async function publishedPost(slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 150) return null;
  try {
    return (await database().query<BlogPost>(
      `SELECT id, slug, title, excerpt, body, published_at, updated_at, revision, category, featured,
       cover_webp IS NOT NULL AS has_cover FROM public.blog_posts
       WHERE slug=$1 AND published_at IS NOT NULL AND published_at <= now()`, [slug]
    )).rows[0] ?? null;
  } catch (error) {
    if (['42P01', '42703'].includes((error as { code?: string }).code ?? '')) return null;
    throw error;
  }
}

export function blogFilters(query: string | undefined, category: string | undefined) {
  return { query: (query ?? '').trim().slice(0, 120), category: blogCategories.find(item => item === category) ?? '' };
}

export function filterPosts(posts: BlogPost[], filters: ReturnType<typeof blogFilters>) {
  const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const query = normalize(filters.query);
  return posts.filter(post => (!filters.category || post.category === filters.category) &&
    (!query || normalize(post.title + ' ' + post.excerpt + ' ' + post.category).includes(query)));
}

export function blogDate(date: Date | null) {
  return date ? new Intl.DateTimeFormat('es-CL', { dateStyle: 'long', timeZone: 'America/Santiago' }).format(date) : '';
}
