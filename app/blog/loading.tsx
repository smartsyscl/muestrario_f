export default function BlogLoading() {
  return <main className="blog-loading" aria-busy="true" aria-label="Cargando revista">
    <div className="container blog-container">
      <div className="blog-skeleton blog-skeleton-kicker" />
      <div className="blog-skeleton blog-skeleton-title" />
      <div className="blog-skeleton blog-skeleton-line" />
      <div className="blog-skeleton blog-skeleton-feature" />
      <span className="blog-visually-hidden">Cargando revista…</span>
    </div>
  </main>;
}
