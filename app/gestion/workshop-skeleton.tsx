export default function WorkshopSkeleton() {
  return (
    <div className="workshop-skeleton" aria-hidden="true">
      <div className="skeleton-heading">
        <span className="skeleton-block skeleton-title" />
        <span className="skeleton-block skeleton-button" />
      </div>
      <div className="skeleton-overview">
        {Array.from({ length: 3 }, (_, i) => (
          <div className="skeleton-card" key={i}>
            <span className="skeleton-block skeleton-label" />
            <span className="skeleton-block skeleton-value" />
          </div>
        ))}
      </div>
      <div className="skeleton-list">
        {Array.from({ length: 3 }, (_, i) => (
          <div className="skeleton-row" key={i}>
            <span className="skeleton-block skeleton-icon" />
            <div>
              <span className="skeleton-block skeleton-label" />
              <span className="skeleton-block skeleton-detail" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
