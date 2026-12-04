// Evidence confidence as a gauge (v1 layouts, #29; the owner, 2026-12-02: "add visuals and such
// too like add a score we use with this here", pasting Bencho's "Score gauge"). Adapted from the
// Bencho "Score gauge" block (gauge, Bencho Pro licence, see README.md): used here, never
// redistributed.
//
// Changed from the block: a read-out, not a control. No drag, press or keys, no slider role: a
// meter whose value is said in words. The scale is the site's 0 to 100 evidence confidence, and
// the band is the API's own trust wording, so it never reads as a credit-score grade. The ticks
// run the site's blue evidence ramp, not red to green: the gauge says how sure the reports are,
// never how bad the incident is or that a reader is safe, and its label says so. It sweeps up to
// the score once on load (CSS, tick by tick); under reduced motion it is simply there.
import "./score-gauge.css";

/* ══ Score gauge ═══════════════════════════════════════════
   A half circle of ticks, lit up to the score. On first sight it
   sweeps up from the bottom of the scale to the score while the
   figure counts.

   ── THE COLOUR IS THE SCALE, NOT THE SCORE ────────────────
   Every tick has a fixed colour for where it sits on the arc: here
   mid grey at the low end to full ink at the high end. Raising the score does not recolour anything; it
   lights more of a scale that was always there, which is why the
   colour under the head can be trusted to mean the same thing at any
   score.

   ── LIT FROM THE FIRST PAINT ───────────────────────────────
   The block's spring is replaced by the drawing itself: the lit run is
   in the page from the server, so the colour is there at rest, without
   script and with reduced motion. The sweep on first sight is a CSS
   animation, tick by tick from the low end, that plays once. */

const N = 41, W = 288, H = 160, CX = W / 2, CY = 150, R = 134;
/* a place on the scale as a colour: the evidence ramp, the counts' light blue to their deep blue
   (round 4 audit: the gauge had drained to grey). Evidence has its own hue, never a verdict's:
   "Worth checking" is violet. */
// with the values as fallbacks, so a stylesheet without the tokens (a stale development server's
// on 2026-12-03) still draws the ticks rather than nothing
const hue = (t: number) => `color-mix(in srgb, var(--c-evidence-lo, #a3a3a3) ${Math.round((1 - t) * 100)}%, var(--c-evidence, #000000))`;
const BASE = 10, LIT = 15, LENS = 9;

export function ScoreGauge({ score, band }: { score: number; band: string }) {
  const target = Math.min(100, Math.max(0, score)) / 100;
  const shown = Math.round(target * 100);
  const head = target * (N - 1);
  /* the knob sits on the last lit tick, so it lines up with the end of the lit run */
  const lastLit = Math.floor(head + 0.001) / (N - 1);
  const ka = Math.PI + lastLit * Math.PI;

  return (
    <div
      className="gag"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={shown}
      aria-valuetext={`${shown} of 100: ${band}`}
      aria-label="Evidence confidence: how sure the reports are, not how safe anyone is"
      data-slot="gauge"
    >
      <svg className="gag-plot" viewBox={`0 0 ${W} ${H}`} aria-hidden>
        {Array.from({ length: N }, (_, i) => {
          const t = i / (N - 1), a = Math.PI + t * Math.PI;
          const on = target > 0 && i <= head + 0.001;
          /* the lens: ticks near the head stand a little taller */
          const lens = on ? Math.exp(-(((i - head) / 2.4) ** 2)) * LENS * 0.45 : 0;
          const len = (on ? LIT : BASE) + lens;
          return (
            <line
              key={i}
              className="gag-tick"
              data-on={on || undefined}
              x1={(CX + Math.cos(a) * R).toFixed(2)}
              y1={(CY + Math.sin(a) * R).toFixed(2)}
              x2={(CX + Math.cos(a) * (R - len)).toFixed(2)}
              y2={(CY + Math.sin(a) * (R - len)).toFixed(2)}
              style={{ ["--c" as string]: hue(t), ["--d" as string]: `${i * 14}ms` }}
            />
          );
        })}
        {target > 0 && (
          <g style={{ ["--c" as string]: hue(lastLit) }}>
            <circle className="gag-knob" cx={(CX + Math.cos(ka) * (R + 9)).toFixed(2)} cy={(CY + Math.sin(ka) * (R + 9)).toFixed(2)} r={5} />
          </g>
        )}
        <text className="gag-figure" x={CX} y={CY - 28}>
          {shown}
        </text>
        <text className="gag-of" x={CX} y={CY - 2}>
          of 100
        </text>
      </svg>
      <p className="gag-title">Evidence confidence</p>
      <p className="gag-band" style={{ ["--c" as string]: hue(target) }}>
        {band}
      </p>
    </div>
  );
}
