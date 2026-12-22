export default function Loading() {
  return <main className="route-loading" aria-busy="true" aria-label="Cargando agenda del taller">
    <div className="route-loading-brand">F de Francisca</div>
    <div className="loading-line loading-wide" />
    <div className="loading-line" />
    <div className="loading-grid" aria-hidden="true">
      {Array.from({ length: 3 }, (_, i) => <span key={i} />)}
    </div>
    <span className="loading-sr">Cargando agenda…</span>
  </main>;
}
