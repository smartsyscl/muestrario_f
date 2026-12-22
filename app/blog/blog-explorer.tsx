'use client';

import { useEffect, useState } from 'react';
import { blogCategories } from '../blog-categories';
import { BlogCover } from './blog-art';
import BlogLink from './blog-link';

export type BlogCard = {
  id: string; slug: string; title: string; excerpt: string; category: string;
  date: string; revision: number; has_cover: boolean;
};
type Filters = { query: string; category: string };
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function BlogExplorer({ posts, initial }: { posts: BlogCard[]; initial: Filters }) {
  const [filters, setFilters] = useState(initial);
  const [input, setInput] = useState(initial.query);
  useEffect(() => {
    function restore() {
      const params = new URLSearchParams(window.location.search);
      const category = blogCategories.find(item => item === params.get('categoria')) ?? '';
      const query = (params.get('q') ?? '').slice(0, 120);
      setFilters({ query, category });
      setInput(query);
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  function apply(next: Filters) {
    setFilters(next);
    const params = new URLSearchParams();
    if (next.query) params.set('q', next.query);
    if (next.category) params.set('categoria', next.category);
    window.history.pushState(null, '', '/blog' + (params.size ? '?' + params : '') + '#articulos');
  }
  const query = normalize(filters.query);
  const results = posts.filter(post => (!filters.category || post.category === filters.category) &&
    (!query || normalize(post.title + ' ' + post.excerpt + ' ' + post.category).includes(query)));
  return <section id="articulos" className="blog-latest" aria-labelledby="latest-title">
    <div className="container blog-container">
      <div className="blog-latest-heading">
        <div><p className="blog-kicker">Revista</p><h2 id="latest-title">Artículos recientes</h2></div>
        <form className="blog-search" action="/blog#articulos" method="get" role="search" onSubmit={event => {
          event.preventDefault();
          apply({ ...filters, query: input.trim().slice(0, 120) });
        }}>
          <label className="blog-visually-hidden" htmlFor="blog-search">Buscar artículos</label>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></svg>
          <input id="blog-search" name="q" placeholder="Buscar artículos" value={input} onChange={event => setInput(event.target.value)} maxLength={120} />
          {filters.category && <input type="hidden" name="categoria" value={filters.category} />}
          <button type="submit">Buscar</button>
        </form>
      </div>
      <div className="blog-categories" role="group" aria-label="Categorías de artículos">
        {['', ...blogCategories].map(category => <button type="button" key={category} aria-pressed={filters.category === category}
          onClick={() => apply({ ...filters, category })}>{category || 'Todos'}</button>)}
      </div>
      <p className="blog-visually-hidden" role="status">{results.length} artículos encontrados</p>
      <div className="blog-results" key={filters.category + ':' + filters.query}>
        {results.length ? <div className="blog-grid">{results.map(post => <article className="blog-card" key={post.id}>
          <BlogLink className="blog-card-cover" href={'/blog/' + post.slug} aria-label={'Leer ' + post.title}>
            <BlogCover id={post.id} revision={post.revision} hasCover={post.has_cover} category={post.category} />
          </BlogLink>
          <div className="blog-card-copy">
            <p className="blog-date">{post.category} · {post.date}</p>
            <h3><BlogLink href={'/blog/' + post.slug}>{post.title}</BlogLink></h3>
            {post.excerpt && <p>{post.excerpt}</p>}
            <BlogLink className="blog-read" href={'/blog/' + post.slug}>Leer historia <span aria-hidden="true">→</span></BlogLink>
          </div>
        </article>)}</div> : <div className="blog-empty">
          <h3>{filters.query || filters.category ? 'No encontramos artículos' : 'Pronto habrá historias'}</h3>
          <p>{filters.query || filters.category ? 'Prueba otra búsqueda o categoría.' : 'Los artículos publicados aparecerán aquí.'}</p>
          {(filters.query || filters.category) && <button className="blog-reset" type="button" onClick={() => { setInput(''); apply({ query: '', category: '' }); }}>Ver todos</button>}
        </div>}
      </div>
    </div>
  </section>;
}
