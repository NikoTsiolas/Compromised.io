// The copy icon from Bencho Pro's "copy-field" (see copy-icon.css for what was kept and dropped):
// lucide's copy and check drawn by hand so the parts can move. Its parent says when the copy is
// made with data-copied.
import "./copy-icon.css";

export function CopyIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <g className="cpi-pages">
        <rect x="8" y="8" width="14" height="14" rx="2" />
        <path className="cpi-back" d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
      </g>
      <path className="cpi-tick" d="M20 6 9 17l-5-5" pathLength={1} strokeWidth="2.4" />
    </svg>
  );
}
