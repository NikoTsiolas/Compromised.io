"use client";
// Where the affected organisation is based, on a dotted globe (v1 layouts, #29; the owner,
// 2026-12-02: "add this as a visual somewhere next to the image with the affected location
// highlighted", pasting Bencho's "Dot globe"). Adapted from the Bencho "Dot globe" block
// (dot-globe, Bencho Pro licence, see README.md): used here, never redistributed.
//
// Changed from the block: no payments, no arcs and no city list. One place, the organisation's
// country as the API states it (its representative point from lib/country-points.ts, never a
// capital or a border), marked in solid colour and named in text beside the globe. Never an
// attacker's location and never a line between places (the owner removed attacker links on
// 2026-12-01). Motion: it turns to face the place once on first sight and then rests; the
// reader may drag it, and it coasts to a stop rather than spinning on its own (nothing loops).
// Under reduced motion it is simply there. The loop runs only while it moves and is on screen.
import { useEffect, useMemo, useRef } from "react";

import "./dot-globe.css";
import { LAND, LAND_H, LAND_STEP, LAND_W } from "./incident-globe/globe-land";

/* ══ Globe ════════════════════════════════════════════════
   A dotted world. The whole sphere is a field of fine dots, faint
   over the sea and bright on land.

   ── THE DOTS ARE EVEN ON THE SPHERE, NOT ON THE MAP ─────
   A grid of latitude and longitude crowds at the poles: every
   row has the same number of points and the rows get shorter.
   So each ring of latitude gets as many dots as its own
   circumference holds — `cos(lat)` of the equator's — and the
   field is the same texture in Brazil and in Greenland. Which
   dots are land is read off a 1.5° map baked in by
   scripts/globe.mjs.

   ── IT IS HELD, NOT ONLY WATCHED ────────────────────────
   Drag to spin it; let go and it coasts on the speed you gave
   it, easing to a stop. It opens facing the place.

   One canvas, one loop, and the loop only runs while the block
   is on screen. */

/* ── the land map ─────────────────────────────────────
   The block inlines lab/globe-land; the same generated map already
   lives beside the Trends globe (incident-globe/globe-land.ts):
   land/sea at 1.5°, 240×120 cells, row 0 at the north pole, column
   0 at 180°W, one bit per cell. Natural Earth 1:110m land (public
   domain) via world-atlas (ISC). */
export type P3 = { x: number; y: number; z: number };
type Dot = P3 & { land: boolean };

const DEG = Math.PI / 180;

let bitmap: Uint8Array | null = null;
function isLand(lat: number, lon: number) {
  if (!bitmap) {
    const raw = atob(LAND);
    bitmap = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bitmap[i] = raw.charCodeAt(i);
  }
  const y = Math.min(LAND_H - 1, Math.max(0, Math.floor((90 - lat) / LAND_STEP)));
  const x = ((Math.floor((lon + 180) / LAND_STEP) % LAND_W) + LAND_W) % LAND_W;
  const i = y * LAND_W + x;
  return ((bitmap[i >> 3] >> (i & 7)) & 1) === 1;
}

export const toSphere = (lat: number, lon: number): P3 => {
  const c = Math.cos(lat * DEG);
  return { x: c * Math.sin(lon * DEG), y: Math.sin(lat * DEG), z: c * Math.cos(lon * DEG) };
};

/* every dot on the sphere, `gap` degrees apart, flagged land/sea */
export function field(gap: number): Dot[] {
  const out: Dot[] = [];
  for (let lat = -90 + gap / 2; lat < 90; lat += gap) {
    const ring = Math.max(1, Math.round((360 / gap) * Math.cos(lat * DEG)));
    for (let k = 0; k < ring; k++) {
      const lon = -180 + (k + 0.5) * (360 / ring);
      out.push({ ...toSphere(lat, lon), land: isLand(lat, lon) });
    }
  }
  return out;
}

const R_SHARE = 112 / 300;

export function DotGlobe({ lat, lon, label, size = 240 }: { lat: number; lon: number; label: string; size?: number }) {
  const cv = useRef<HTMLCanvasElement | null>(null);
  const pts = useMemo(() => (typeof window === "undefined" ? [] : field(3.2)), []);

  useEffect(() => {
    const el = cv.current;
    if (!el || !pts.length) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const SIZE = size;
    const R = SIZE * R_SHARE * 1.18;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = SIZE * dpr;
    el.height = SIZE * dpr;
    ctx.scale(dpr, dpr);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* it faces the place, its latitude tipped level with the eye (less for the far north and south) */
    const goal = -lon * DEG;
    const tilt = Math.max(-0.6, Math.min(0.6, lat * DEG * 0.8));
    /* first sight: a short turn in to the place, once */
    let spin = still ? goal : goal + 1.1;
    let aim: number | null = still ? null : goal;
    let vel = 0;
    let held: { x: number; t: number } | null = null;
    let last = performance.now();
    let raf = 0;
    let seen = false;
    let running = false;
    const place = toSphere(lat, lon);

    const draw = () => {
      // read at every draw: the theme can change after the first one (round 3: on the dark theme
      // the land was drawn in the light theme's ink, black on black)
      const style = getComputedStyle(el);
      const ink = style.color;
      const mark = style.getPropertyValue("--glb-mark").trim() || ink;
      const ch = ink.match(/\d+/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
      const onLight = ch[0] + ch[1] + ch[2] < 384;
      const sa = Math.sin(spin), ca = Math.cos(spin);
      const st = Math.sin(tilt), ct = Math.cos(tilt);
      const view = (p: P3) => {
        const x1 = p.x * ca + p.z * sa;
        const z1 = -p.x * sa + p.z * ca;
        return { x: x1, y: p.y * ct - z1 * st, z: p.y * st + z1 * ct };
      };
      const cx = SIZE / 2, cy = SIZE / 2;
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = ink;
      /* the field: land bright, the sea a faint texture, both fading toward the rim */
      for (const p of pts) {
        const v = view(p);
        if (v.z <= 0) continue;
        const d = p.land ? 1.75 * (0.6 + 0.4 * v.z) : 1.1;
        ctx.globalAlpha = p.land ? 0.28 + 0.6 * v.z : (0.04 + 0.1 * v.z) * (onLight ? 1.7 : 1);
        ctx.fillRect(cx + v.x * R - d / 2, cy - v.y * R - d / 2, d, d);
      }
      /* the place: one solid mark in the page's colour for it (no ring: a ring reads as a glowing dot) */
      const v = view(place);
      if (v.z > 0.05) {
        const sx = cx + v.x * R, sy = cy - v.y * R;
        ctx.globalAlpha = 1;
        ctx.fillStyle = mark;
        ctx.strokeStyle = mark;
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (aim !== null && !held) {
        spin += (aim - spin) * (1 - Math.exp(-dt * 3.2));
        if (Math.abs(aim - spin) < 0.002) {
          spin = aim;
          aim = null;
        }
      } else if (!held) {
        spin += vel * dt;
        vel *= Math.pow(0.04, dt);
      }
      draw();
      /* the loop runs only while something moves and it is on screen */
      if (seen && (aim !== null || held || Math.abs(vel) > 0.01)) raf = requestAnimationFrame(frame);
      else running = false;
    };
    const wake = () => {
      if (running || !seen) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    draw();
    const themed = new MutationObserver(() => draw());
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    const io = new IntersectionObserver(([row]) => {
      seen = row.isIntersecting;
      if (seen) wake();
    });
    io.observe(el);

    const down = (e: PointerEvent) => {
      held = { x: e.clientX, t: performance.now() };
      vel = 0;
      aim = null;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* scripted pointers */
      }
      wake();
    };
    const move = (e: PointerEvent) => {
      if (!held) return;
      const now = performance.now();
      const d = ((e.clientX - held.x) / R) * 0.9;
      spin += d;
      const dts = Math.max(0.008, (now - held.t) / 1000);
      vel = vel * 0.5 + (d / dts) * 0.5;
      held = { x: e.clientX, t: now };
      wake();
    };
    const up = (e: PointerEvent) => {
      if (!held) return;
      held = null;
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        /* never captured */
      }
      vel = still ? 0 : Math.max(-6, Math.min(6, vel));
      wake();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      themed.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [pts, lat, lon, size]);

  return <canvas ref={cv} className="glb" style={{ width: size, height: size }} role="img" aria-label={label} data-slot="globe" />;
}
