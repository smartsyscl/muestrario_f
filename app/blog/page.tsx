import Link from 'next/link';
import StoreNav from '../store-nav';
import { blogDate, blogFilters, filterPosts, publishedPosts } from '../blog-data';
import { blogCategories } from '../blog-validation';
import BlogArt, { BlogCover } from './blog-art';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Blog · F de Francisca' };

export default async function Blog({ searchParams }: { searchParams: Promise<{ q?: string; categoria?: string }> }) {
  const params = await searchParams;
  const filters = blogFilters(params.q, params.categoria);
  const posts = await publishedPosts();
  const featured = posts.find(post => post.featured) ?? posts[0];
  const results = filterPosts(posts, filters);
  const categoryHref = (category: string) => {
    const query = new URLSearchParams();
    if (filters.query) query.set('q', filters.query);
    if (category) query.set('categoria', category);
    return '/blog' + (query.size ? '?' + query : '') + '#articulos';
  };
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
                <Link className="blog-button" href={'/blog/' + featured.slug}>Leer artículo <span aria-hidden="true">→</span></Link>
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
              <Link className="blog-button" href="/muestrario">Explorar catálogo <span aria-hidden="true">→</span></Link>
            </aside>
          </div>
        </div>
      </section>
      <section id="articulos" className="container blog-container blog-latest" aria-labelledby="latest-title">
        <div className="blog-latest-heading">
          <div><p className="blog-kicker">Revista</p><h2 id="latest-title">Artículos recientes</h2></div>
          <form className="blog-search" action="/blog#articulos" method="get" role="search">
            <label className="sr-only" htmlFor="blog-search">Buscar artículos</label>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>
            <input id="blog-search" name="q" placeholder="Buscar artículos" defaultValue={filters.query} maxLength={120} />
            {filters.category && <input type="hidden" name="categoria" value={filters.category} />}
            <button type="submit">Buscar</button>
          </form>
        </div>
        <nav className="blog-categories" aria-label="Categorías de artículos">
          {['', ...blogCategories].map(category => <Link key={category} href={categoryHref(category)}
            aria-current={filters.category === category ? 'true' : undefined}>{category || 'Todos'}</Link>)}
        </nav>
        {results.length ? <div className="blog-grid">{results.map(post => <article className="blog-card" key={post.id}>
          <Link className="blog-card-cover" href={'/blog/' + post.slug} aria-label={'Leer ' + post.title}>
            <BlogCover id={post.id} revision={post.revision} hasCover={post.has_cover} category={post.category} />
          </Link>
          <div className="blog-card-copy">
            <p className="blog-date">{post.category} · {blogDate(post.published_at)}</p>
            <h3><Link href={'/blog/' + post.slug}>{post.title}</Link></h3>
            {post.excerpt && <p>{post.excerpt}</p>}
            <Link className="blog-read" href={'/blog/' + post.slug}>Leer historia <span aria-hidden="true">→</span></Link>
          </div>
        </article>)}</div> : <div className="blog-empty">
          <h3>{filters.query || filters.category ? 'No encontramos artículos' : 'Pronto habrá historias'}</h3>
          <p>{filters.query || filters.category ? 'Prueba otra búsqueda o categoría.' : 'Los artículos publicados aparecerán aquí.'}</p>
          {(filters.query || filters.category) && <Link className="blog-read" href="/blog#articulos">Ver todos</Link>}
        </div>}
      </section>
    </main>
  </>;
}
