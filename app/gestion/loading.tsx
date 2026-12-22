import WorkshopSkeleton from './workshop-skeleton';

export default function Loading() {
  return <main className="route-loading" aria-busy="true" aria-label="Cargando agenda del taller">
    <WorkshopSkeleton />
    <span className="loading-sr">Cargando agenda…</span>
  </main>;
}
