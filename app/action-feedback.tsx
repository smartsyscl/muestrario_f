export default function ActionFeedback({ state }: { state: 'loading' | 'queued' }) {
  return <span className={`action-feedback action-feedback--${state}`} aria-hidden="true">
    {state === 'loading' ? <svg viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" strokeDasharray="42 15" strokeLinecap="round" />
    </svg> : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 12 4 4 10-10" />
    </svg>}
  </span>;
}
