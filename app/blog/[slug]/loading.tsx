export default function ArticleLoading() {
  return <main className="blog-loading" aria-busy="true" aria-label="Cargando artículo">
    <div className="blog-loading-article">
      <div className="blog-skeleton blog-skeleton-kicker" />
      <div className="blog-skeleton blog-skeleton-title" />
      <div className="blog-skeleton blog-skeleton-feature" />
      <div className="blog-skeleton blog-skeleton-line" />
      <span className="blog-visually-hidden">Cargando artículo…</span>
    </div>
  </main>;
}
