'use server';

import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import sharp from 'sharp';
import { authorizedAdmin } from '../auth';
import { database } from '../../db';
import { blogFields, blogSlugBase } from '../../blog-validation';

export async function savePost(form: FormData) {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  const parsed = blogFields.safeParse({
    title: form.get('title'), excerpt: form.get('excerpt'), body: form.get('body'),
    category: form.get('category') || 'Taller',
    id: form.get('id') || undefined, revision: form.get('revision') || undefined
  });
  if (!parsed.success) redirect('/gestion/blog?estado=invalido');
  const { title, excerpt, body, category, id, revision } = parsed.data;
  const publish = form.get('publish') === 'on';
  const featured = form.get('featured') === 'on';
  const removeCover = form.get('removeCover') === 'on';
  const file = form.get('cover');
  let cover: Buffer | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > 3000000 || !['image/jpeg','image/png','image/webp'].includes(file.type))
      redirect('/gestion/blog?estado=imagen');
    try {
      const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 20000000, animated: false });
      const info = await image.metadata();
      if (!['jpeg','png','webp'].includes(info.format ?? '')) throw new Error('Formato');
      cover = await image.rotate().resize(1280, 800, { fit: 'cover', withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
      if (cover.length > 500000) throw new Error('Tamaño');
    } catch { redirect('/gestion/blog?estado=imagen'); }
  }
  if (id) {
    if (!revision) redirect('/gestion/blog?estado=invalido');
    const result = await database().query(
      `UPDATE public.blog_posts SET title=$1, excerpt=$2, body=$3,
       published_at=CASE WHEN $4 THEN COALESCE(published_at, now()) ELSE NULL END,
       category=$7, featured=$8, cover_webp=CASE WHEN $9::bytea IS NOT NULL THEN $9::bytea WHEN $10 THEN NULL ELSE cover_webp END,
       updated_at=now(), revision=revision+1 WHERE id=$5 AND revision=$6`,
      [title, excerpt, body, publish, id, revision, category, featured, cover, removeCover]);
    if (!result.rowCount) redirect('/gestion/blog?estado=conflicto');
  } else {
    const base = blogSlugBase(title);
    const slug = base + '-' + randomUUID().slice(0, 8);
    await database().query(
      `INSERT INTO public.blog_posts (slug,title,excerpt,body,published_at,category,featured,cover_webp)
       VALUES ($1,$2,$3,$4,CASE WHEN $5 THEN now() ELSE NULL END,$6,$7,$8)`,
      [slug, title, excerpt, body, publish, category, featured, cover]);
  }
  redirect('/gestion/blog?estado=guardado');
}
