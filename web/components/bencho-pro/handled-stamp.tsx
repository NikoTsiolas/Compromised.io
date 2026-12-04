// "Handled", stamped on a service's tile on Home when every incident there that asks something of
// its customers has been marked done by this reader (the Home prototype, 2026-12-03; the owner:
// "completion and collection only, like a handled stamp on a tile"). Adapted from the Bencho
// "Approve stamp" block (stamp, Bencho Pro licence, see README.md): used here, never
// redistributed. Kept: it lands, it does not appear: oversized, closing on the tile
// fast with no bounce, eleven degrees off level, and the tile under it jolts. Changed: no blur
// (nothing on the site blurs), CSS keyframes instead of framer-motion, the "done" teal, a small round mark sized to a tile, no
// button of its own, and simply there under reduced motion. It says the reader marked the
// incidents done, never that they are safe.
import "./handled-stamp.css";

export function HandledStamp() {
  return (
    <span className="hst" data-slot="handled-stamp">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="29" />
        <circle cx="32" cy="32" r="24.5" strokeWidth="1" />
      </svg>
      <b>Handled</b>
    </span>
  );
}
