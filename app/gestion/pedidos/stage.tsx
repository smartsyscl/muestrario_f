import { labels } from './workshop';

const paths: Record<string, string> = {
  quote_requested: 'M5 3h11l3 3v15H5z M8 10h8 M8 14h5',
  quote_ready: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2',
  review: 'M5 3h14M5 21h14M7 3v4l5 5-5 5v4M17 3v4l-5 5 5 5v4',
  rejected: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M9 9l6 6 M15 9l-6 6',
  queued: 'M4 4h16v16H4z M7 12l3 3 7-7',
  making: 'M8 4h8l4 10H4z M12 14v5 M7 20h10',
  ready: 'M3 8l9-5 9 5v10l-9 4-9-4z M3 8l9 4 9-4 M12 12v10',
  delivered: 'M4 12l5 5L20 6'
};

export function StageIcon({ stage }: { stage: string }) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[stage]} />
    </svg>
  );
}

export function StageBadge({ stage }: { stage: string }) {
  return (
    <span className="stage-label" data-stage={stage}>
      <StageIcon stage={stage} />
      {stage === 'queued' ? 'Abono recibido · Por iniciar' : labels[stage]}
    </span>
  );
}

export function StageTrail({ stage }: { stage: string }) {
  const payment = ['review', 'rejected'].includes(stage) ? stage : 'quote_ready';
  const stages = ['quote_requested', payment, 'queued', 'making', 'ready', 'delivered'];
  const current = stages.indexOf(stage);
  return (
    <div>
      <p className="trail-caption" aria-hidden="true">
        Etapa {current + 1} de {stages.length} ·{' '}
        <strong>{labels[stage]}</strong>
      </p>
      <ol className="stage-trail" aria-label="Etapas del pedido">
        {stages.map((key, i) => (
          <li
            key={key}
            data-complete={i < current}
            aria-current={i === current ? 'step' : undefined}
          >
            <span className="trail-icon">
              <StageIcon stage={i < current ? 'delivered' : key} />
            </span>
            <span>{labels[key]}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
