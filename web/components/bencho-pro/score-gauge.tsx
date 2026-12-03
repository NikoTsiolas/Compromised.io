"use client";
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
// the score once on first sight; under reduced motion it is simply there.
import { useEffect, useRef, useState } from "react";
import { useMotionValueEvent, useReducedMotion, useSpring } from "framer-motion";

import "./score-gauge.css";

/* ══ Score gauge ═══════════════════════════════════════════
   A half circle of ticks, lit up to the score. On first sight it
   sweeps up from the bottom of the scale to the score while the
   figure counts.

   ── THE COLOUR IS THE SCALE, NOT THE SCORE ────────────────
   Every tick has a fixed colour for where it sits on the arc: here
   the evidence ramp's lightest blue at the low end to its deepest at
   the high end. Raising the score does not recolour anything; it
   lights more of a scale that was always there, which is why the
   colour under the head can be trusted to mean the same thing at any
   score.

   ── ONE SPRING IS THE SCORE ───────────────────────────────
   A spring carries the drawn value to the score. Every tick's length,
   the knob's place and the figure are read off that one value, so
   they can never disagree. */

const N = 41, W = 288, H = 160, CX = W / 2, CY = 150, R = 134;
/* a place on the scale as a colour: the evidence ramp, light to deep */
const hue = (t: number) =>
  t < 0.5
    ? `color-mix(in srgb, var(--c-heat-1) ${(1 - t * 2) * 100}%, var(--c-heat-2))`
    : `color-mix(in srgb, var(--c-heat-2) ${(1 - (t - 0.5) * 2) * 100}%, var(--c-heat-4))`;
const BASE = 10, LIT = 15, LENS = 9;

export function ScoreGauge({ score, band }: { score: number; band: string }) {
  const still = useReducedMotion();
  const target = Math.min(100, Math.max(0, score)) / 100;
  const s = useSpring(still ? target : 0, { stiffness: 120, damping: 24 });
  const [f, setF] = useState(still ? target : 0);
  useMotionValueEvent(s, "change", setF);
  const box = useRef<HTMLDivElement | null>(null);

  /* the sweep up to the score, once, when it first comes into view */
  useEffect(() => {
    if (still) {
      s.jump(target);
      return;
    }
    const el = box.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      s.set(target);
      return;
    }
    const seen = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        s.set(target);
        seen.disconnect();
      }
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, [s, still, target]);

  /* the figure is the score itself from the first paint (and without script); the arc sweeps */
  const shown = Math.round(target * 100);
  const head = f * (N - 1);
  /* the knob sits on the last lit tick, so it lines up with the end of the lit run */
  const lastLit = Math.floor(head + 0.001) / (N - 1);
  const ka = Math.PI + lastLit * Math.PI;

  return (
    <div
      ref={box}
      className="gag"
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(target * 100)}
      aria-valuetext={`${Math.round(target * 100)} of 100: ${band}`}
      aria-label="Evidence confidence: how sure the reports are, not how safe anyone is"
      data-slot="gauge"
    >
      <div className="gag-head">
        <span className="gag-title">Evidence confidence</span>
        <span className="gag-band" style={{ ["--c" as string]: hue(target) }}>
          {band}
        </span>
      </div>
      <svg className="gag-plot" viewBox={`0 0 ${W} ${H}`} aria-hidden>
        {Array.from({ length: N }, (_, i) => {
          const t = i / (N - 1), a = Math.PI + t * Math.PI;
          const on = f > 0 && i <= head + 0.001;
          /* the lens: ticks near the head swell a little */
          const lens = on ? Math.exp(-(((i - head) / 2.4) ** 2)) * LENS * 0.45 : 0;
          const len = (on ? LIT : BASE) + lens;
          return (
            <line
              key={i}
              className="gag-tick"
              data-on={on || undefined}
              x1={CX + Math.cos(a) * R}
              y1={CY + Math.sin(a) * R}
              x2={CX + Math.cos(a) * (R - len)}
              y2={CY + Math.sin(a) * (R - len)}
              style={{ ["--c" as string]: hue(t) }}
            />
          );
        })}
        {f > 0 && (
          <g style={{ ["--c" as string]: hue(lastLit) }}>
            <circle className="gag-knob" cx={CX + Math.cos(ka) * (R + 9)} cy={CY + Math.sin(ka) * (R + 9)} r={4.5} />
          </g>
        )}
        <text className="gag-figure" x={CX} y={CY - 30}>
          {shown}
        </text>
        <text className="gag-of" x={CX} y={CY - 4}>
          of 100
        </text>
      </svg>
      <p className="gag-note">How sure the reports are. Not how serious it is, and not about you.</p>
    </div>
  );
}
