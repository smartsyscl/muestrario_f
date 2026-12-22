import Link from 'next/link';
import StoreNav from '../store-nav';
import { blogDate, publishedPosts } from '../blog-data';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Blog · F de Francisca' };

export default async function Blog() {
  const posts = await publishedPosts();
  return <>
    <StoreNav active="blog" />
    <main className="container blog-page">
      <p className="checkout-eyebrow">F de Francisca</p>
      <h1>Historias del taller</h1>
      <p className="blog-intro">Ideas, procesos y novedades sobre nuestras lámparas.</p>
      {posts.length ? <div className="blog-grid">{posts.map(post => <article className="blog-card" key={post.id}>
        <p className="blog-date">{blogDate(post.published_at)}</p>
        <h2><Link href={'/blog/' + post.slug}>{post.title}</Link></h2>
        {post.excerpt && <p>{post.excerpt}</p>}
        <Link className="blog-read" href={'/blog/' + post.slug}>Leer historia <span aria-hidden="true">→</span></Link>
      </article>)}</div> : <section className="blog-empty"><h2>Pronto habrá historias</h2><p>Mientras tanto, puedes explorar la carta de colores.</p><Link className="blog-read" href="/muestrario">Ir al catálogo →</Link></section>}
    </main>
  </>;
}
