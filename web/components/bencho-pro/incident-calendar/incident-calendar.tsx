"use client";

// The incident log's calendar (#18). Bencho Pro: adapted from the "Standing calendar" block
// (standing-calendar), whose comments are kept below where the code they describe is kept.
//
// Kept: a column per week and a square per day, darker the more was recorded; the switch to
// stand the calendar up into bars as tall as their day (the camera tipping back and turning, the
// bars sprung so they land a touch past their height, a wave running across the weeks); faces
// painted back to front; pointing at any day, flat or standing, for its date and its count; a
// drag turning it while it stands; the month names along the near edge; the two-icon switch.
// Changed for Compromised: real per-day counts from GET /v1/days replace the demo's commits;
// the blue and violet ramp is replaced by one ink ramp (tokens --c-heat-0..4 in globals.css);
// days with no data (before tracking began, or still to come in the year) are one quiet empty
// cell outside the ramp, never the "none" grey, so they never read as "nothing happened";
// choosing a day that has incidents (click, or Enter on the keyboard) reports it to the page,
// which narrows its incidents to that day, while empty and quiet days only show their label; arrow keys move between days and a live region says each
// day's date and count; reduced motion stands and lays the calendar down at once. The stats
// tiles and the commit wording are gone; the caller writes the caption and the figures.

/* ══ Standing calendar ════════════════════════════════════
   Half a year of commits as a calendar, the way a code host draws it:
   a column per week, a square per day, darker the more was shipped.
   Switch to Skyline and the calendar stands up — the camera tips back
   and turns while every day rises into a bar as tall as its commits,
   a wave running from the first week to the last. Switch back and it
   lies down again. Point at any day, flat or standing, for its date
   and its commits; while it stands, drag to turn it.

   ── ONE NUMBER IS THE MORPH ─────────────────────────────
   `t` runs 0 (the book, seen from straight above) to 1 (the skyline,
   seen from well above with the weeks rising gently to the right). The
   camera's tilt and turn and every bar's height are read off it,
   so the tilt and the rise cannot fall out of step. It is sprung, so
   the bars land a touch past their height and settle. A bar's own
   rise starts a beat after the week before it — the wave.

   ── BOXES, PAINTED BACK TO FRONT ────────────────────────
   Each day is a box: a top and the two sides that face you. They
   are sorted by depth every frame and filled far to near, so nearer
   bars cover farther ones, which is all the hidden-surface work an
   orthographic view of boxes on a grid needs. The sides are the top's
   colour only a touch darker, so the skyline reads clean. */
import { ChartNoAxesColumn, Grip } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import "./incident-calendar.css";

export type CalendarDay = {
  /** A UTC calendar day, "YYYY-MM-DD". */
  date: string;
  /** False before the earliest report we hold, and for days still to come. */
  tracked: boolean;
  count: number;
  /** A day of the year that has not happened yet. */
  future?: boolean;
};

/** Only a day with incidents can be chosen; the others show their label and nothing more. */
export const choosable = (d: CalendarDay | undefined) => Boolean(d && d.tracked && d.count > 0);

const DAYS = 7;
const CELL = 12;
const GAP = 3;
const STEP = CELL + GAP;

/** The four steps of the key above zero: 1, 2, 3, 4 or more. */
export const LEVELS = [1, 2, 3, 4] as const;
export const level = (n: number) => (n <= 0 ? 0 : Math.min(4, n));

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const dayLabel = (iso: string) =>
  utc(iso).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
export const countLabel = (d: CalendarDay) =>
  d.future
    ? "Still to come"
    : !d.tracked
    ? "Not tracked yet"
    : d.count === 0
      ? "No incidents recorded"
      : `${d.count} ${d.count === 1 ? "incident" : "incidents"}`;

/* a polygon with its corners rounded by r, or as near r as each corner's
   two edges allow: at half a square's side, a square becomes a circle */
function rounded(ctx: CanvasRenderingContext2D, q: [number, number][], r: number) {
  const n = q.length;
  const mid = (a: [number, number], b: [number, number]): [number, number] => [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
  ];
  const start = mid(q[n - 1], q[0]);
  ctx.moveTo(start[0], start[1]);
  for (let k = 0; k < n; k++) {
    const a = q[k],
      b = q[(k + 1) % n],
      prev = q[(k + n - 1) % n];
    const lim =
      Math.min(Math.hypot(a[0] - prev[0], a[1] - prev[1]), Math.hypot(b[0] - a[0], b[1] - a[1])) /
      2;
    ctx.arcTo(a[0], a[1], b[0], b[1], Math.min(r, lim));
  }
}

type RGB = [number, number, number];
/* a colour as the browser reports it ("rgb(…)") or as a token holds it ("#rrggbb", or "#rgb"
   once the CSS is minified) */
const rgb = (s: string): RGB => {
  const hex = s.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return (s.match(/[\d.]+/g)?.slice(0, 3).map(Number) as RGB) ?? [17, 17, 17];
};
const mix = (a: RGB, b: RGB, k: number): RGB => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
const css = (c: RGB) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;

export function IncidentCalendar({
  days,
  selected,
  onSelect,
  width = 328,
  height = 168,
  label,
  standing: standingProp,
}: {
  /** Flat (false) or standing (true), when the caller draws the switch (it then is not drawn
   * here). Left out, the calendar keeps the state and draws the block's own switch. */
  standing?: boolean;
  /** Oldest first, ending today. */
  days: CalendarDay[];
  selected: string | null;
  onSelect: (date: string) => void;
  width?: number;
  height?: number;
  /** What the calendar shows, for screen readers. */
  label: string;
}) {
  const W = width;
  const H = height;
  const [ownStanding, setStanding] = useState(false);
  const standing = standingProp ?? ownStanding;
  const [tip, setTip] = useState<{ x: number; y: number; i: number } | null>(null);
  const [cursor, setCursor] = useState<number>(() => Math.max(0, days.length - 1));
  const [focused, setFocused] = useState(false);
  const cv = useRef<HTMLCanvasElement | null>(null);
  const announceId = useId();
  const onSelectRef = useRef(onSelect);

  /* weeks start on a Monday: the first day sits in its weekday's row */
  const grid = useMemo(() => {
    const offset = days.length ? (utc(days[0].date).getUTCDay() + 6) % 7 : 0;
    const cells = days.map((d, i) => ({ ...d, w: Math.floor((offset + i) / DAYS), d: (offset + i) % DAYS }));
    const weeks = cells.length ? cells[cells.length - 1].w + 1 : 0;
    /* month labels over the first week each month starts in (Compromised: the first month is
       named too when it starts the grid, and a label too close to the one before is left out,
       so two names never run together) */
    const months: { w: number; label: string }[] = [];
    let last = -1;
    const name = (iso: string) =>
      utc(iso).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
    for (const c of cells) {
      const m = utc(c.date).getUTCMonth();
      if (last === -1) {
        last = m;
        if (c.date.endsWith("-01")) months.push({ w: c.w, label: name(c.date) });
      } else if (m !== last && c.d === 0) {
        last = m;
        const prev = months[months.length - 1];
        if (!prev || c.w - prev.w >= 3) months.push({ w: c.w, label: name(c.date) });
      }
    }
    const cap = Math.max(4, ...cells.map((c) => c.count));
    return { cells, weeks, months, cap };
  }, [days]);

  const live = useRef({ standing, selected, cursor, grid, focused: false });
  const wake = useRef(() => {});
  /* the loop reads the latest state from here, and repaints once it changes */
  useLayoutEffect(() => {
    live.current = { ...live.current, standing, selected, cursor, grid };
    onSelectRef.current = onSelect;
    wake.current();
  });

  useEffect(() => {
    const el = cv.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = W * dpr;
    el.height = H * dpr;
    ctx.scale(dpr, dpr);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    /* the morph and its speed, and how far a drag has turned it */
    let t = live.current.standing ? 1 : 0;
    let tv = 0;
    let turn = 0;
    let turnAim = 0;
    let hover = -1;
    let ink: RGB = [17, 17, 17];
    let ground: RGB = [255, 255, 255];
    let heat: RGB[] = [];
    let outline: RGB = [214, 211, 204];
    let font = "system-ui, sans-serif";
    let inkAt = -1e9;
    let raf = 0;
    let last = 0;
    let held: { x: number; turn: number; moved: boolean } | null = null;
    /* every face drawn this frame and whose day it is, for pointing:
       a standing bar is mostly side, and a side is still that day */
    const tops: { i: number; q: [number, number][] }[] = [];

    const frame = (now: number) => {
      const dt = last ? Math.min(0.033, (now - last) / 1000) : 1 / 60;
      last = now;
      const { standing: up, grid: g, selected: chosen, cursor: at, focused } = live.current;
      const still = motion.matches;
      const goal = up ? 1 : 0;
      if (still) {
        t = goal;
        tv = 0;
      } else {
        /* a little under-damped: the bars land past their height */
        const k = 150,
          c = 2 * Math.sqrt(k) * 0.62;
        tv += (k * (goal - t) - c * tv) * dt;
        t += tv * dt;
      }
      if (!up) turnAim = 0;
      turn += (turnAim - turn) * (still ? 1 : 1 - Math.exp(-dt * (held ? 30 : 8)));

      /* the inks, read off the canvas (its colour is the card's ink,
         its background the card's ground), twice a second at most
         (Compromised: and the ramp, from the --c-heat-* tokens) */
      if (now - inkAt > 500) {
        const cs = getComputedStyle(el);
        ink = rgb(cs.color);
        ground = rgb(cs.backgroundColor);
        heat = [0, 1, 2, 3, 4].map((k) => rgb(cs.getPropertyValue(`--c-heat-${k}`) || cs.color));
        outline = rgb(cs.getPropertyValue("--c-heat-untracked") || "rgb(214,211,204)");
        font = cs.fontFamily || font;
        inkAt = now;
      }
      const dark: RGB = [0, 0, 0];

      /* the camera: from straight above to tipped back and turned */
      const ts = Math.max(0, Math.min(1.08, t));
      /* seen from well above and turned a little, the weeks rising gently
         toward the back right: enough turn that each day stands apart
         from the one behind it. A drag turns it further */
      const pitch = (90 - 40 * ts) * (Math.PI / 180);
      const yaw = (-20 * Math.min(1, ts) + turn) * (Math.PI / 180);
      const sy = Math.sin(yaw),
        cyw = Math.cos(yaw);
      const sp = Math.sin(pitch),
        cp = Math.cos(pitch);
      /* world: x along the weeks, y down the days, z up; centred */
      const ox = (g.weeks * STEP) / 2,
        oy = (DAYS * STEP) / 2;
      const proj = (x: number, y: number, z: number) => {
        const X = x - ox,
          Y = y - oy;
        const rx = X * cyw - Y * sy;
        const ry = X * sy + Y * cyw;
        return { sx: rx, sy: ry * sp - z * cp, depth: ry * cp + z * sp };
      };
      /* gentler than a tower: the busiest day stands about three
         squares tall, so the skyline never closes into a wall */
      const tall = 44;
      const spread = 0.3;

      type Face = {
        pts: [number, number][];
        fill: string | null;
        stroke?: string;
        depth: number;
        i: number;
        top?: true;
      };
      const faces: Face[] = [];
      for (let i = 0; i < g.cells.length; i++) {
        const n = g.cells[i];
        const lv = level(n.count);
        /* the wave: a week rises a beat after the one before it */
        const lag = (n.w / Math.max(1, g.weeks - 1)) * spread;
        const rise = Math.max(0, Math.min(1.15, (t - lag) / (1 - spread)));
        const z = n.count > 0 ? Math.max(2, (n.count / g.cap) * tall) * rise : 0;
        const x0 = n.w * STEP,
          y0 = n.d * STEP,
          x1 = x0 + CELL,
          y1 = y0 + CELL;
        const c = (x: number, y: number, zz: number) => proj(x, y, zz);
        const top = [c(x0, y0, z), c(x1, y0, z), c(x1, y1, z), c(x0, y1, z)];
        const col = n.tracked ? heat[lv] ?? ink : ground;
        const depth = c((x0 + x1) / 2, (y0 + y1) / 2, z / 2).depth;
        if (z > 0.3) {
          /* the two sides that face the camera: the front (the later
             day, nearer you) and whichever end the turn shows */
          const sideA = [c(x0, y1, z), c(x1, y1, z), c(x1, y1, 0), c(x0, y1, 0)];
          const sideB =
            sy < 0
              ? [c(x0, y0, z), c(x0, y1, z), c(x0, y1, 0), c(x0, y0, 0)]
              : [c(x1, y0, z), c(x1, y1, z), c(x1, y1, 0), c(x1, y0, 0)];
          /* barely shaded: the front a touch darker than the top, an end
             a touch more, and an end only once a drag shows it */
          faces.push({
            pts: sideA.map((p) => [p.sx, p.sy]),
            fill: css(mix(col, dark, 0.22)),
            depth: depth - 0.01,
            i,
          });
          if (Math.abs(sy) > 0.06)
            faces.push({
              pts: sideB.map((p) => [p.sx, p.sy]),
              fill: css(mix(col, dark, 0.34)),
              depth: depth - 0.02,
              i,
            });
        }
        // No data (before tracking, or still to come): the full cell in --c-heat-untracked, one
        // quiet empty square like a code host's year, outside the ramp and fainter than "none".
        const topPts: [number, number][] = top.map((p) => [p.sx, p.sy]);
        faces.push({
          pts: topPts,
          fill: n.tracked
            ? css(i === hover ? mix(col, ink, 0.25) : col)
            : css(i === hover ? mix(outline, ink, 0.12) : outline),
          depth,
          i,
          top: true,
        });
      }
      faces.sort((a, b) => a.depth - b.depth);

      /* fit: centre what is drawn (the month names too), and shrink it
         if it would spill */
      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity;
      const labelPts = g.months.map((m) => {
        const p = proj(m.w * STEP, DAYS * STEP + 20, 0);
        return [p.sx, p.sy] as [number, number];
      });
      for (const f of [...faces.map((f) => f.pts), labelPts])
        for (const [x, y] of f) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      const s = Math.min(3, (W - 2) / (maxX - minX || 1), (H - 12) / (maxY - minY || 1));
      /* (Compromised: the flat calendar starts at the column's left text edge, like the chart
         beside it; standing, it is centred so the turned skyline has room both ways) */
      const centred = W / 2 - ((minX + maxX) / 2) * s;
      const flush = 1 - minX * s;
      const dx = flush + (centred - flush) * Math.min(1, ts);
      const dy = H / 2 - ((minY + maxY) / 2) * s;

      ctx.clearRect(0, 0, W, H);
      tops.length = 0;
      /* the flat book's corners: rounded squares. They belong to the flat
         view and sharpen into boxes as the calendar stands, so the bars
         stay crisp */
      const round = CELL * 0.18 * s * Math.max(0, 1 - Math.min(1, ts) * 1.6);
      const ring: { q: [number, number][] }[] = [];
      const day0 = (f: Face) => (g.cells[f.i]?.count ?? 0) > 0;
      for (const f of faces) {
        const q = f.pts.map(([x, y]) => [dx + x * s, dy + y * s] as [number, number]);
        ctx.beginPath();
        if (f.top && round > 0.2) rounded(ctx, q, round);
        else q.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        if (f.fill) {
          ctx.fillStyle = f.fill;
          ctx.fill();
          /* (Compromised: standing, every face gets a hairline in the ground's colour, so two
             tall neighbours read as two days, not one block) */
          if (ts > 0.05 && day0(f)) {
            ctx.strokeStyle = css(ground);
            ctx.globalAlpha = Math.min(1, ts);
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
        if (f.stroke) {
          ctx.strokeStyle = f.stroke;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        tops.push({ i: f.i, q });
        const day = g.cells[f.i];
        if (f.top && (day?.date === chosen || (focused && f.i === at))) ring.push({ q });
      }
      /* the chosen day (and the keyboard's day): a plain ink outline,
         drawn last so no bar covers it (Compromised: 2.5px outside the
         square, against the ground, so it reads on the darkest step too) */
      ctx.strokeStyle = css(ink);
      ctx.lineWidth = 1.5;
      for (const { q } of ring) {
        const mx = q.reduce((a, p) => a + p[0], 0) / q.length;
        const my = q.reduce((a, p) => a + p[1], 0) / q.length;
        ctx.beginPath();
        q.forEach(([x, y], k) => {
          const d = Math.hypot(x - mx, y - my) || 1;
          const px = x + ((x - mx) / d) * 3.5,
            py = y + ((y - my) / d) * 3.5;
          return k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        });
        ctx.closePath();
        ctx.stroke();
      }

      /* the month names ride along the near edge, under the last row,
         so standing bars never bury them */
      ctx.font = `400 11px ${font}`;
      ctx.fillStyle = css(mix(ground, ink, 0.62));
      ctx.textBaseline = "alphabetic";
      for (const m of g.months) {
        const p = proj(m.w * STEP, DAYS * STEP + 20, 0);
        ctx.fillText(m.label, dx + p.sx * s, dy + p.sy * s);
      }

      const moving =
        Math.abs(goal - t) > 0.0005 || Math.abs(tv) > 0.001 || Math.abs(turnAim - turn) > 0.05;
      raf = moving || held ? requestAnimationFrame(frame) : 0;
      if (!raf) last = 0;
    };
    const go = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    /* the canvas reads its inks only while it draws, and nothing it
       draws changes when the theme or the Fill does — so it is told:
       a change of either re-reads the colours and paints once
       (Compromised: the theme is the `dark` class on <html>) */
    const recolour = new MutationObserver(() => {
      inkAt = -1e9;
      go();
    });
    recolour.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    wake.current = go;
    go();

    /* the canvas may be drawn scaled on the wall */
    const local = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const k = W / (r.width || W);
      return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, k };
    };
    const inside = (q: [number, number][], x: number, y: number) => {
      let c = false;
      for (let a = 0, b = q.length - 1; a < q.length; b = a++) {
        if (
          q[a][1] > y !== q[b][1] > y &&
          x < ((q[b][0] - q[a][0]) * (y - q[a][1])) / (q[b][1] - q[a][1]) + q[a][0]
        )
          c = !c;
      }
      return c;
    };
    const pick = (x: number, y: number) => {
      /* nearest first: the last drawn face under the point */
      for (let k = tops.length - 1; k >= 0; k--) if (inside(tops[k].q, x, y)) return tops[k].i;
      return -1;
    };
    const move = (e: PointerEvent) => {
      const p = local(e);
      if (held) {
        if (Math.abs(e.clientX - held.x) > 4) held.moved = true;
        turnAim = Math.max(-40, Math.min(40, held.turn + (e.clientX - held.x) * p.k * 0.35));
        go();
        return;
      }
      const i = pick(p.x, p.y);
      if (i !== hover) {
        hover = i;
        go();
      }
      el.dataset.hover = choosable(live.current.grid.cells[i]) ? "true" : "";
      setTip(i >= 0 ? { x: p.x, y: p.y, i } : null);
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      held = { x: e.clientX, turn: turnAim, moved: false };
      /* it throws for a pointer that is not live; the turn works without */
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* fine without */
      }
      go();
    };
    const up = (e: PointerEvent) => {
      if (!held) return;
      const wasDrag = held.moved && live.current.standing;
      held = null;
      try {
        if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      } catch {
        /* already gone */
      }
      if (wasDrag) return;
      const p = local(e);
      const i = pick(p.x, p.y);
      const day = live.current.grid.cells[i];
      if (day) setCursor(i);
      if (choosable(day)) onSelectRef.current(day.date);
    };
    const leave = () => {
      hover = -1;
      el.dataset.hover = "";
      setTip(null);
      go();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      recolour.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", leave);
    };
  }, [W, H]);

  /* the keyboard: one tab stop, arrows move a day or a week, Home and
     End jump to the ends, Enter or Space chooses */
  const onKey = (e: React.KeyboardEvent) => {
    const n = grid.cells.length;
    const moves: Record<string, number> = {
      ArrowUp: -1,
      ArrowDown: 1,
      ArrowLeft: -7,
      ArrowRight: 7,
      Home: -n,
      End: n,
    };
    if (e.key in moves) {
      e.preventDefault();
      setCursor((c) => Math.max(0, Math.min(n - 1, c + moves[e.key])));
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const day = grid.cells[cursor];
      if (choosable(day)) onSelect(day.date);
    }
  };

  const day = tip ? grid.cells[tip.i] : null;
  const focusDay = grid.cells[cursor];

  return (
    <div className="icl" data-standing={standing || undefined}>
      {standingProp === undefined && (
      <ToggleGroup
        value={[standing ? "standing" : "flat"]}
        onValueChange={(v) => v[0] && setStanding(v[0] === "standing")}
        aria-label="Calendar view"
        size="sm"
        className="icl-seg"
      >
        {/* the two views as their own pictures: the flat book, the bars */}
        <ToggleGroupItem value="flat" variant="outline" className="rounded-full text-ink-3 hover:bg-transparent hover:text-ink aria-pressed:bg-transparent aria-pressed:border-ink aria-pressed:text-ink data-[pressed]:border-ink data-[pressed]:text-ink" aria-label="Flat calendar" title="Flat calendar">
          <Grip aria-hidden className="size-3.5" strokeWidth={2} />
        </ToggleGroupItem>
        <ToggleGroupItem value="standing" variant="outline" className="rounded-full text-ink-3 hover:bg-transparent hover:text-ink aria-pressed:bg-transparent aria-pressed:border-ink aria-pressed:text-ink data-[pressed]:border-ink data-[pressed]:text-ink" aria-label="Stand the days up as bars" title="Stand the days up as bars">
          <ChartNoAxesColumn aria-hidden className="size-3.5" strokeWidth={2} />
        </ToggleGroupItem>
      </ToggleGroup>
      )}
      <div className="icl-stage">
        <canvas
          ref={cv}
          className="icl-cv"
          style={{ width: W, height: H }}
          tabIndex={0}
          role="group"
          aria-roledescription="calendar"
          aria-label={`${label}. Arrow keys move between days, Enter shows a day's incidents.`}
          aria-describedby={announceId}
          onKeyDown={onKey}
          onFocus={() => {
            live.current.focused = true;
            setFocused(true);
            wake.current();
          }}
          onBlur={() => {
            live.current.focused = false;
            setFocused(false);
            wake.current();
          }}
        />
        {day && (
          <span className="icl-tip" style={{ left: tip!.x, top: tip!.y }} aria-hidden>
            <b>{countLabel(day)}</b>
            {dayLabel(day.date)}
          </span>
        )}
        <span id={announceId} className="sr-only" aria-live="polite">
          {focused && focusDay ? `${dayLabel(focusDay.date)}: ${countLabel(focusDay)}` : ""}
        </span>
      </div>
    </div>
  );
}
