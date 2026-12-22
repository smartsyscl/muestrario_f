import Link from 'next/link';
import { redirect } from 'next/navigation';
import { authorizedAdmin } from '../auth';
import { database } from '../../db';
import type { BlogPost } from '../../blog-data';
import { blogCategories } from '../../blog-validation';
import { savePost } from './actions';
import MobileNavigation from '../mobile-navigation';
import '../pedidos/workshop.css';
import '../../blog/blog.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Blog del taller · F de Francisca', robots: { index: false, follow: false } };

function PostForm({ post }: { post?: BlogPost }) {
  return <form className="quote-form blog-form" action={savePost}>
    {post && <><input type="hidden" name="id" value={post.id} /><input type="hidden" name="revision" value={post.revision} /></>}
    <label>Título<input name="title" maxLength={120} required defaultValue={post?.title} /></label>
    <label>Resumen<input name="excerpt" maxLength={240} defaultValue={post?.excerpt} /></label>
    <label>Categoría<select name="category" defaultValue={post?.category ?? 'Taller'}>
      {blogCategories.map(category => <option key={category}>{category}</option>)}
    </select></label>
    <label>Portada<input name="cover" type="file" accept="image/jpeg,image/png,image/webp" /></label>
    <p>JPG, PNG o WebP hasta 3 MB. Recomendado 1280 × 800 px.</p>
    {post?.has_cover && <label className="blog-publish"><input type="checkbox" name="removeCover" /> Quitar portada actual</label>}
    <label>Contenido<textarea name="body" rows={10} maxLength={20000} required defaultValue={post?.body} /></label>
    <p>Separa los párrafos con una línea en blanco.</p>
    <label className="blog-publish"><input type="checkbox" name="publish" defaultChecked={!!post?.published_at} /> Publicado en el sitio</label>
    <label className="blog-publish"><input type="checkbox" name="featured" defaultChecked={!!post?.featured} /> Destacar en el blog</label>
    <button className="btn" type="submit">Guardar artículo</button>
  </form>;
}

export default async function ManageBlog({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  if (!(await authorizedAdmin())) redirect('/gestion/pedidos');
  const { estado } = await searchParams;
  let posts: BlogPost[] = [];
  let migration = false;
  try {
    posts = (await database().query<BlogPost>(
      `SELECT id,slug,title,excerpt,body,published_at,updated_at,revision,category,featured,
       cover_webp IS NOT NULL AS has_cover FROM public.blog_posts ORDER BY updated_at DESC LIMIT 200`)).rows;
  } catch (error) {
    if (['42P01','42703'].includes((error as { code?: string }).code ?? '')) migration = true;
    else throw error;
  }
  return <main className="container management work-desk">
    <MobileNavigation active="" />
    <aside className="work-rail">
      <img className="work-mark" src="/img/favicon.png" width="42" height="42" alt="F de Francisca" />
      <nav className="work-nav" aria-label="Taller">
        <Link href="/gestion/pedidos">← Volver al taller</Link>
        <Link href="/gestion/blog" aria-current="page">Blog</Link>
      </nav>
    </aside>
    <div className="work-pane blog-admin">
      <header className="management-heading"><h1>Blog del taller</h1></header>
      <p>Escribe historias y decide cuándo publicarlas.</p>
      {estado === 'guardado' && <p role="status">Artículo guardado.</p>}
      {estado === 'invalido' && <p role="alert">Revisa los campos del artículo.</p>}
      {estado === 'conflicto' && <p role="alert">El artículo cambió. Recarga y revisa la versión actual.</p>}
      {estado === 'imagen' && <p role="alert">No pudimos procesar la portada. Usa JPG, PNG o WebP de hasta 3 MB.</p>}
      {migration ? <p role="alert">Aplica las migraciones 022 y 023 pendientes para habilitar el blog.</p> : <>
        <section className="management-card"><h2>Nuevo artículo</h2><PostForm /></section>
        {posts.map(post => <details className="management-card blog-edit" key={post.id}>
          <summary><strong>{post.title}</strong><span>{post.published_at ? 'Publicado' : 'Borrador'}</span></summary>
          {post.published_at && <Link className="blog-read" href={'/blog/' + post.slug}>Ver artículo ↗</Link>}
          <PostForm post={post} />
        </details>)}
      </>}
    </div>
  </main>;
}
