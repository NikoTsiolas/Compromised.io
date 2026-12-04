"use client";
// A step's tick box on Home's "Your next step" (the Home prototype, 2026-12-03). Adapted from the
// Bencho "Check key" block (check-key, Bencho Pro licence, see README.md): used here, never
// redistributed. Kept: a soft wash at rest; ticked, an ink fill opens out from the middle on the
// pop curve, the key swells once, and the tick draws itself over it. Changed: a real checkbox
// with the step's own words as its name, our tokens (the fill is the "done" teal, not ink), 40px,
// and no motion at all under reduced motion.
import "./check-key.css";

export function CheckKey({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className="ckey"
      data-on={checked || undefined}
      onClick={() => onChange(!checked)}
      data-slot="check-key"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 12.5l4 4L18 8" pathLength={1} />
      </svg>
    </button>
  );
}
