"use client";
// "This week" on Home (the Home prototype, 2026-12-03): the dotted globe turning slowly, with a
// solid mark where each of this week's incidents' organisations is based (GET /v1/places, never
// where an attack came from). It is the one looping thing on the site (the owner, 2026-12-03:
// "something looping possibly at the top, but something very minimal"): one turn in about two
// minutes, only while it is on screen and the tab is visible, and still under reduced motion.
// Adapted from the Bencho "Dot globe" block (dot-globe, Bencho Pro licence, see README.md) through
// dot-globe.tsx, whose dot field it shares: used here, never redistributed.
import { useEffect, useMemo, useRef } from "react";

import "./dot-globe.css";
import { field, toSphere } from "./dot-globe";

const TURN = (Math.PI * 2) / 120; // radians a second: one turn in two minutes

export function WeekGlobe({ places, label, size = 168 }: { places: { lat: number; lon: number }[]; label: string; size?: number }) {
  const cv = useRef<HTMLCanvasElement | null>(null);
  const pts = useMemo(() => (typeof window === "undefined" ? [] : field(4)), []);
  const marks = useMemo(() => places.map((p) => toSphere(p.lat, p.lon)), [places]);

  useEffect(() => {
    const el = cv.current;
    if (!el || !pts.length) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const R = size * 0.46;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = size * dpr;
    el.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // it opens facing the first place, or Europe and Africa
    let spin = marks.length ? -Math.atan2(marks[0].x, marks[0].z) : -0.2;
    const tilt = 0.32;
    let raf = 0;
    let seen = false;
    let last = 0;

    const draw = () => {
      const style = getComputedStyle(el);
      const ink = style.color;
      const mark = style.getPropertyValue("--glb-mark").trim() || ink;
      const ch = ink.match(/\d+/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
      const onLight = ch[0] + ch[1] + ch[2] < 384;
      const sa = Math.sin(spin), ca = Math.cos(spin), st = Math.sin(tilt), ct = Math.cos(tilt);
      const view = (p: { x: number; y: number; z: number }) => {
        const x1 = p.x * ca + p.z * sa;
        const z1 = -p.x * sa + p.z * ca;
        return { x: x1, y: p.y * ct - z1 * st, z: p.y * st + z1 * ct };
      };
      const c = size / 2;
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = ink;
      for (const p of pts) {
        const v = view(p);
        if (v.z <= 0) continue;
        const d = p.land ? 1.5 * (0.6 + 0.4 * v.z) : 1;
        ctx.globalAlpha = p.land ? 0.25 + 0.55 * v.z : (0.04 + 0.1 * v.z) * (onLight ? 1.7 : 1);
        ctx.fillRect(c + v.x * R - d / 2, c - v.y * R - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = mark;
      for (const m of marks) {
        const v = view(m);
        if (v.z <= 0.05) continue;
        ctx.beginPath();
        ctx.arc(c + v.x * R, c - v.y * R, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const frame = (now: number) => {
      spin += TURN * Math.min(0.1, (now - last) / 1000);
      last = now;
      draw();
      raf = requestAnimationFrame(frame);
    };
    const sync = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (seen && !motion.matches && document.visibilityState === "visible") {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    draw();
    const themed = new MutationObserver(() => draw());
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    const io = new IntersectionObserver(([row]) => {
      seen = row.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      themed.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, [pts, marks, size]);

  return <canvas ref={cv} className="glb" style={{ width: size, height: size, cursor: "default" }} role="img" aria-label={label} data-slot="week-globe" />;
}
