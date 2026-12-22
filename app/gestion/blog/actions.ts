'use server';

import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { authorizedAdmin } from '../auth';
import { database } from '../../db';
import { blogFields, blogSlugBase } from '../../blog-validation';

export async function savePost(form: FormData) {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  const parsed = blogFields.safeParse({
    title: form.get('title'), excerpt: form.get('excerpt'), body: form.get('body'),
    id: form.get('id') || undefined, revision: form.get('revision') || undefined
  });
  if (!parsed.success) redirect('/gestion/blog?estado=invalido');
  const { title, excerpt, body, id, revision } = parsed.data;
  const publish = form.get('publish') === 'on';
  if (id) {
    if (!revision) redirect('/gestion/blog?estado=invalido');
    const result = await database().query(
      `UPDATE public.blog_posts SET title=$1, excerpt=$2, body=$3,
       published_at=CASE WHEN $4 THEN COALESCE(published_at, now()) ELSE NULL END,
       updated_at=now(), revision=revision+1 WHERE id=$5 AND revision=$6`,
      [title, excerpt, body, publish, id, revision]);
    if (!result.rowCount) redirect('/gestion/blog?estado=conflicto');
  } else {
    const base = blogSlugBase(title);
    const slug = base + '-' + randomUUID().slice(0, 8);
    await database().query(
      'INSERT INTO public.blog_posts (slug,title,excerpt,body,published_at) VALUES ($1,$2,$3,$4,CASE WHEN $5 THEN now() ELSE NULL END)',
      [slug, title, excerpt, body, publish]);
  }
  redirect('/gestion/blog?estado=guardado');
}
