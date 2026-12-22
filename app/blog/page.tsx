import Link from 'next/link';
import StoreNav from '../store-nav';
import { blogDate, blogFilters, publishedPosts } from '../blog-data';
import BlogArt, { BlogCover } from './blog-art';
import BlogLink from './blog-link';
import BlogExplorer from './blog-explorer';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Blog · F de Francisca' };

export default async function Blog({ searchParams }: { searchParams: Promise<{ q?: string; categoria?: string }> }) {
  const params = await searchParams;
  const filters = blogFilters(params.q, params.categoria);
  const posts = await publishedPosts();
  const featured = posts.find(post => post.featured) ?? posts[0];
  const cards = posts.map(post => ({
    id: post.id, slug: post.slug, title: post.title, excerpt: post.excerpt,
    category: post.category, revision: post.revision, has_cover: post.has_cover, date: blogDate(post.published_at)
  }));
  return <>
    <StoreNav active="blog" />
    <main className="blog-page">
      <section className="blog-hero" aria-labelledby="blog-title">
        <div className="container blog-container">
          <p className="blog-kicker">F de Francisca · Revista</p>
          <h1 id="blog-title">Historias del taller</h1>
          <p className="blog-intro">Inspiración, materiales y procesos detrás de cada lámpara.</p>
          <div className="blog-feature-layout">
            {featured ? <article className="blog-feature">
              <div className="blog-feature-copy">
                <span className="blog-tag">Artículo destacado</span>
                <p className="blog-date">{blogDate(featured.published_at)} · {featured.category}</p>
                <h2>{featured.title}</h2>
                {featured.excerpt && <p>{featured.excerpt}</p>}
                <BlogLink className="blog-button" href={'/blog/' + featured.slug}>Leer artículo <span aria-hidden="true">→</span></BlogLink>
              </div>
              <div className="blog-feature-cover"><BlogCover id={featured.id} revision={featured.revision} hasCover={featured.has_cover} category={featured.category} /></div>
            </article> : <div className="blog-feature">
              <div className="blog-feature-copy">
                <span className="blog-tag">El taller</span>
                <h2>Una mirada a nuestro proceso</h2>
                <p>Pronto compartiremos historias sobre diseño, color y fabricación.</p>
              </div>
              <div className="blog-feature-cover"><BlogArt /></div>
            </div>}
            <aside className="blog-promo">
              <span className="blog-kicker">F de Francisca</span>
              <h2>Diseña tu propia lámpara</h2>
              <p>Explora los tonos Cotton y crea una combinación a tu medida.</p>
              <BlogLink className="blog-button" href="/muestrario">Explorar catálogo <span aria-hidden="true">→</span></BlogLink>
            </aside>
          </div>
        </div>
      </section>
      <BlogExplorer key={filters.category + ':' + filters.query} posts={cards} initial={filters} />
    </main>
  </>;
}
