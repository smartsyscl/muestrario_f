import { z } from 'zod';

export const blogFields = z.object({
  title: z.string().trim().min(1).max(120),
  excerpt: z.string().trim().max(240),
  body: z.string().trim().min(1).max(20000),
  id: z.string().uuid().optional(),
  revision: z.coerce.number().int().positive().optional()
});

export function blogSlugBase(title: string) {
  return title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100).replace(/-$/g, '') || 'historia';
}
