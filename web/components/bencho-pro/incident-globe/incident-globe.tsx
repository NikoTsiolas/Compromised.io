"use client";

// The incident log's globe (#18). Bencho Pro: adapted from the "Orders globe" block
// (orders-globe), whose comments are kept below where the code they describe is kept.
//
// Kept: the Globe block's dotted world (the same land map and the same even field of dots), the
// drag that coasts back to its own slow turn, a press on a place turning the globe to it by the
// short way round, the tag over the place under the pointer, the loop running only while the
// canvas is on screen.
// Changed for Compromised: the cities are countries, each placed where the affected organisations
// are based (never where an attack came from), sized by how many incidents are there in the
// period; real figures from GET /v1/places replace the demo's random arrivals; every dot is the
// card's ink (no hues for the top three); a fresh order's "ring out" and the pop are removed:
// dots are solid and still. A chosen place carries a plain 1.5px outline and the globe holds on
// it while it stays chosen. The tag uses the site's sans. With reduced motion the globe does not
// turn on its own and every turn lands at once.
//
// The canvas is a picture. It is never the only way in: the place list beside it (rendered by
// the caller) is the keyboard and screen-reader path to the same places.
// (#19, the owner: "have it to where the users can click on the dots while the globe is spinning
// in the minimized version": the turn stops while the pointer is over the globe, and a press
// lands on a dot within `reach` px of its edge, so a moving dot can be caught.)
// (2026-12-01, the owner: "if i touch and drag the map ... when i let go it never resumes
// rotating": the hold under the pointer is for a mouse resting on the globe only, never a touch,
// and it lets go after a drag until the pointer leaves, so a released globe coasts back to its
// own turn. And "blue dots on the map locations affected. and red locations as to where there
// are hackers from": places are solid dots in --c-globe-hit; attacker links, states a
// government has linked a named group to, are rings in --c-globe-origin, so the two differ in
// shape as well as colour. An attacker link's code is `origin:` and its country.)

/* ══ Orders globe ═════════════════════════════════════════
   Where the orders come from, as a card — today, this week or this month, from the pill: the Globe block's
   dotted world with a dot on every city an order came from,
   the total under it, a share bar and the three biggest cities. Every
   few seconds an order lands — its city's dot rings out,
   the total ticks over and the top three keep their count.

   ── THE GLOBE IS THE GLOBE BLOCK'S ──────────────────────
   The same land map and the same even field of dots (field, toSphere,
   from Globe.tsx), so the two read as one world. Drag it and it coasts
   on the speed you gave it, back to its own slow turn; point at a pin
   and it says its city and its orders.

   ── A CITY'S DOT IS ITS SHARE ───────────────────────────
   Each city is a solid dot on the surface, as large as its share of
   the orders; one turning away shrinks and fades toward the rim
   before it goes. */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";

import { LAND, LAND_H, LAND_STEP, LAND_W } from "./globe-land";
import "./incident-globe.css";

/* ── inlined from lab/Globe ──────────────────────── */
/* ══ Globe ════════════════════════════════════════════════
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
   it, easing back to its own slow turn. It opens facing home.

   One canvas, one loop, and the loop only runs while the block
   is on screen. */

type P3 = { x: number; y: number; z: number };
type Dot = P3 & { land: boolean };

const DEG = Math.PI / 180;

let bitmap: Uint8Array | null = null;
function land() {
  if (!bitmap) {
    const raw = atob(LAND);
    bitmap = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bitmap[i] = raw.charCodeAt(i);
  }
  return bitmap;
}

function isLand(lat: number, lon: number) {
  const y = Math.min(LAND_H - 1, Math.max(0, Math.floor((90 - lat) / LAND_STEP)));
  const x = ((Math.floor((lon + 180) / LAND_STEP) % LAND_W) + LAND_W) % LAND_W;
  const i = y * LAND_W + x;
  return ((land()[i >> 3] >> (i & 7)) & 1) === 1;
}

const toSphere = (lat: number, lon: number): P3 => {
  const c = Math.cos(lat * DEG);
  return { x: c * Math.sin(lon * DEG), y: Math.sin(lat * DEG), z: c * Math.cos(lon * DEG) };
};

/* every dot on the sphere, `gap` degrees apart, flagged land/sea */
function field(gap: number): Dot[] {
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

export type GlobePlace = {
  /** ISO 3166-1 alpha-2 code. */
  country: string;
  name: string;
  lat: number;
  lon: number;
  count: number;
};

const countLabel = (n: number) => `${n} ${n === 1 ? "incident" : "incidents"}`;
const reportLabel = (n: number) => `${n} ${n === 1 ? "report names" : "reports name"} its groups`;

/** The code a press on an attacker link reports: `origin:` and its country. */
export const originCode = (country: string) => `origin:${country}`;

export function IncidentGlobe({
  places,
  origins = [],
  size = 220,
  selected = null,
  onSelect,
  interactive = true,
  speed = 24,
  reach = 12,
  paused = false,
  className,
}: {
  /** Hold its own turn (keyboard focus is in the place list beside it). */
  paused?: boolean;
  /** How far outside a dot's edge a press still lands on it, in the canvas's px. */
  reach?: number;
  places: GlobePlace[];
  /** Attacker links: states a government has linked a named group to, drawn as rings. */
  origins?: GlobePlace[];
  /** The canvas's width and height in CSS pixels. */
  size?: number;
  /** The chosen place's code: the globe turns to it and holds there. */
  selected?: string | null;
  /** A press (not a drag) on a place's dot. */
  onSelect?: (country: string) => void;
  /** False: no drag and no pointing (the compact globe, which opens the map as a whole). */
  interactive?: boolean;
  /** How fast it turns on its own, 0..100; never with reduced motion. */
  speed?: number;
  className?: string;
}) {
  const cv = useRef<HTMLCanvasElement | null>(null);
  /* the field: a little sparser on a small disc */
  const gap = size >= 300 ? 2.6 : 3.2;
  const pts = useMemo(() => field(gap), [gap]);
  const live = useRef({ places, origins, selected, onSelect, interactive, speed, reach, paused });
  /* the loop reads the latest props from here; kept current after every render */
  useLayoutEffect(() => {
    live.current = { places, origins, selected, onSelect, interactive, speed, reach, paused };
  });

  useEffect(() => {
    const el = cv.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const SIZE = size;
    const R = SIZE * 0.41;
    /* the busiest place's dot radius, px; the rest scale down from it */
    const DOT = SIZE >= 300 ? 8 : 6;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = SIZE * dpr;
    el.height = SIZE * dpr;
    ctx.scale(dpr, dpr);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let raf = 0;
    let seen = true;
    /* open on the Atlantic, between the two shores most incidents are placed on */
    let spin = 40 * DEG;
    const TILT = 18 * DEG;
    let tilt = TILT;
    let vel = 0;
    let held: { x: number; t: number } | null = null;
    /* a press, kept to tell a click from a drag, and what it was on */
    let press: { x: number; y: number; on: string | null } | null = null;
    /* ── a click on a city turns the globe to it ─────────────────
       The spin that brings a longitude to the front is minus that
       longitude, and the tilt that centres a latitude is that
       latitude, so the city lands dead centre. (Compromised: it
       holds there while the place stays chosen, then goes back to
       its own slow turn.) */
    let aimed: string | null = null;
    let aim: { spin: number; tilt: number } | null = null;
    let last = performance.now();
    let ink = "#111111";
    let onLight = true;
    let font = "system-ui, sans-serif";
    /* (Compromised: places' dots wear --c-globe-hit, attacker links' rings --c-globe-origin) */
    let dotInk = ink;
    let ringInk = ink;
    let inkAt = 0;
    let hover: string | null = null;
    /* (Compromised: a mouse rests over the globe; its own turn waits, so a dot can be caught.
       After a drag it does not wait again until the pointer has left: let go, and it turns.) */
    let over = false;
    let dragged = false;
    const spots: { code: string; x: number; y: number; r: number; ring: boolean }[] = [];

    const aimAt = (code: string | null) => {
      aimed = code;
      const place = !code
        ? null
        : code.startsWith("origin:")
          ? live.current.origins.find((p) => originCode(p.country) === code)
          : live.current.places.find((p) => p.country === code);
      if (!place) {
        aim = null;
        return;
      }
      const want = -place.lon * DEG;
      const turns = Math.round((spin - want) / (Math.PI * 2));
      aim = {
        spin: want + turns * Math.PI * 2,
        tilt: Math.max(-60, Math.min(60, place.lat)) * DEG,
      };
      vel = 0;
    };

    const frame = (now: number) => {
      /* never below zero: a frame's own timestamp can fall a hair before
         the clock read at mount, and a negative step ran the dots' easing
         backward into a negative radius, which the canvas throws on */
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      const still = motion.matches;
      const { speed: sp, places: list, selected: chosen } = live.current;
      if (chosen !== aimed) aimAt(chosen);
      /* what the turn is doing, on the canvas for tests and debugging */
      const state = held
        ? "dragging"
        : aim
          ? "aimed"
          : (over && !dragged) || live.current.paused
            ? "held"
            : still
              ? "still"
              : "turning";
      if (el.dataset.motion !== state) el.dataset.motion = state;
      if (aim && !held) {
        const e = still ? 1 : 1 - Math.exp(-dt * 4.5);
        spin += (aim.spin - spin) * e;
        tilt += (aim.tilt - tilt) * e;
        vel = 0;
      } else if ((over && !dragged) || live.current.paused) {
        /* (Compromised: held still, turn and lean, while it is being pointed at or the keyboard
           is in its place list, so a dot stays where the reader is aiming) */
        vel = 0;
      } else if (!held) {
        spin += ((sp / 100) * 0.45 * (still ? 0 : 1) + vel) * dt;
        vel *= Math.pow(0.04, dt);
        /* back to its usual lean after a turn to a city */
        tilt += (TILT - tilt) * (still ? 1 : 1 - Math.exp(-dt * 1.5));
      }
      if (now - inkAt > 500) {
        const cs = getComputedStyle(el);
        ink = cs.color;
        font = cs.fontFamily || font;
        dotInk = cs.getPropertyValue("--c-globe-hit").trim() || ink;
        ringInk = cs.getPropertyValue("--c-globe-origin").trim() || ink;
        const ch = ink.match(/\d+/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
        onLight = ch[0] + ch[1] + ch[2] < 384;
        inkAt = now;
      }
      const sa = Math.sin(spin),
        ca = Math.cos(spin);
      const st = Math.sin(tilt),
        ct = Math.cos(tilt);
      const view = (p: P3) => {
        const x1 = p.x * ca + p.z * sa;
        const z1 = -p.x * sa + p.z * ca;
        return { x: x1, y: p.y * ct - z1 * st, z: p.y * st + z1 * ct };
      };
      const cx = SIZE / 2,
        cy = SIZE / 2;
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = ink;
      ctx.strokeStyle = ink;

      /* the world, as the Globe block draws it: land bright, the sea
         a faint texture, both fading toward the rim. The sea is
         stronger on a dark ground than a light one: light dots at a
         low alpha over near-black sink into it, where the same alpha
         of ink on white still reads, so the dark fill needs about
         twice the weight to show the same texture */
      for (const p of pts) {
        const v = view(p);
        if (v.z <= 0) continue;
        const d = p.land ? 1.6 * (0.6 + 0.4 * v.z) : 1.1;
        ctx.globalAlpha = p.land
          ? 0.3 + 0.6 * v.z
          : (0.025 + 0.05 * v.z) * (onLight ? 1.5 : 2.6);
        ctx.fillRect(cx + v.x * R - d / 2, cy - v.y * R - d / 2, d, d);
      }

      /* the places: a solid dot on the surface, larger the more
         incidents, fading toward the rim. (Compromised: no ring-out.)
         Area grows with the count, so the radius with its square root. */
      const max = Math.max(1, ...list.map((c) => c.count));
      spots.length = 0;
      let tagged: { c: GlobePlace; x: number; y: number; r: number; ring: boolean } | null = null;
      const drawn = list
        .map((c) => ({ c, v: view(toSphere(c.lat, c.lon)) }))
        .filter((d) => d.v.z > 0.04)
        .sort((a, b) => a.v.z - b.v.z);
      for (const { c, v } of drawn) {
        const share = Math.sqrt(c.count / max);
        const depth = Math.min(1, v.z * 1.6);
        const x = cx + v.x * R,
          y = cy - v.y * R;
        const isChosen = chosen === c.country;
        const isHover = hover === c.country;
        const r = Math.max(2, (DOT * (0.4 + 0.6 * share) + (isHover ? 1 : 0)) * (0.6 + 0.4 * depth));
        ctx.globalAlpha = isHover || isChosen ? 1 : 0.55 + 0.45 * depth;
        ctx.fillStyle = ctx.strokeStyle = dotInk;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        if (isChosen) {
          ctx.globalAlpha = 1;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x, y, r + 3.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = ctx.strokeStyle = ink;
        spots.push({ code: c.country, x, y, r, ring: false });
        if (isHover || (isChosen && !hover)) tagged = { c, x, y, r, ring: false };
      }

      /* the attacker links: a ring, over any place's dot in the same country, larger the more
         reports name its groups */
      const links = live.current.origins;
      const most = Math.max(1, ...links.map((c) => c.count));
      const rings = links
        .map((c) => ({ c, v: view(toSphere(c.lat, c.lon)) }))
        .filter((d) => d.v.z > 0.04)
        .sort((a, b) => a.v.z - b.v.z);
      for (const { c, v } of rings) {
        const code = originCode(c.country);
        const share = Math.sqrt(c.count / most);
        const depth = Math.min(1, v.z * 1.6);
        const x = cx + v.x * R,
          y = cy - v.y * R;
        const isChosen = chosen === code;
        const isHover = hover === code;
        const r = Math.max(4, (DOT * (0.7 + 0.6 * share) + (isHover ? 1 : 0)) * (0.6 + 0.4 * depth));
        ctx.globalAlpha = isHover || isChosen ? 1 : 0.6 + 0.4 * depth;
        ctx.strokeStyle = ringInk;
        ctx.lineWidth = isChosen ? 3 : 2;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
        spots.push({ code, x, y, r, ring: true });
        if (isHover || (isChosen && !hover)) tagged = { c, x, y, r, ring: true };
      }
      ctx.strokeStyle = ink;

      /* the pointed-at pin's tag: its city and its orders
         (Compromised: its country and its incidents, in the card's own
         colours turned over, the site's sans) */
      if (tagged && live.current.interactive) {
        const { c, x, y, r, ring } = tagged;
        ctx.globalAlpha = 1;
        const name = ring ? `${c.name}: attacker link` : c.name;
        const sub = ring ? reportLabel(c.count) : countLabel(c.count);
        ctx.font = `700 12px ${font}`;
        const wName = ctx.measureText(name).width;
        ctx.font = `400 12px ${font}`;
        const w = Math.max(wName, ctx.measureText(sub).width) + 16;
        const lx = Math.min(SIZE - w - 2, Math.max(2, x - w / 2));
        const above = y - r - 48 > 2;
        const ly = above ? y - r - 48 : Math.min(SIZE - 42, y + r + 6);
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.rect(lx, ly, w, 40);
        ctx.fill();
        const ground = getComputedStyle(el).backgroundColor;
        ctx.fillStyle = ground && ground !== "rgba(0, 0, 0, 0)" ? ground : onLight ? "#fff" : "#111";
        ctx.textBaseline = "alphabetic";
        ctx.font = `700 12px ${font}`;
        ctx.fillText(name, lx + 8, ly + 17);
        ctx.font = `400 12px ${font}`;
        ctx.fillText(sub, lx + 8, ly + 32);
      }

      ctx.globalAlpha = 1;
      if (seen) raf = requestAnimationFrame(frame);
    };

    const io = new IntersectionObserver(([row]) => {
      const was = seen;
      seen = row.isIntersecting;
      if (seen && !was) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(el);
    raf = requestAnimationFrame(frame);

    /* the canvas may be drawn scaled (the wall fits blocks to their
       card), so the pointer is mapped through its drawn size */
    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const k = SIZE / (r.width || SIZE);
      const px = (e.clientX - r.left) * k,
        py = (e.clientY - r.top) * k;
      let best: string | null = null;
      let near = live.current.reach;
      for (const s of spots) {
        /* inside a ring counts as on it, a hair behind a place's own dot in the same country */
        const e = Math.hypot(s.x - px, s.y - py) - s.r;
        const d = s.ring ? Math.max(0, e) + 1 : e;
        if (d < near) {
          near = d;
          best = s.code;
        }
      }
      return best;
    };
    const down = (e: PointerEvent) => {
      if (!live.current.interactive) return;
      held = { x: e.clientX, t: performance.now() };
      press = { x: e.clientX, y: e.clientY, on: at(e) };
      vel = 0;
      /* it throws for a pointer that is not live; the drag works without */
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* scripted pointers */
      }
    };
    const move = (e: PointerEvent) => {
      if (!live.current.interactive) return;
      /* a touch has no resting pointer: only a mouse holds the turn */
      over = e.pointerType === "mouse";
      if (!held) {
        const over = at(e);
        hover = over;
        el.dataset.hover = over ? "true" : "";
        return;
      }
      const r = el.getBoundingClientRect();
      const k = SIZE / (r.width || SIZE);
      const now = performance.now();
      const d = (((e.clientX - held.x) * k) / R) * 0.9;
      /* a drag takes the globe back from a turn to a city */
      if (Math.abs(e.clientX - (press?.x ?? e.clientX)) > 4) aim = null;
      spin += d;
      const dts = Math.max(0.008, (now - held.t) / 1000);
      vel = vel * 0.5 + (d / dts) * 0.5;
      held = { x: e.clientX, t: now };
    };
    const up = (e: PointerEvent) => {
      if (!held) return;
      held = null;
      try {
        if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      } catch {
        /* never captured */
      }
      vel = motion.matches ? 0 : Math.max(-8, Math.min(8, vel));
      /* a press that hardly moved, on a city: a click */
      const code = press?.on ?? null;
      const moved = press ? Math.hypot(e.clientX - press.x, e.clientY - press.y) : 99;
      press = null;
      /* a drag: let it go back to its own turn, even with the mouse still on it */
      if (moved >= 5) dragged = true;
      if (e.pointerType !== "mouse") over = false;
      if (code && moved < 5) {
        vel = 0;
        live.current.onSelect?.(code);
      }
    };
    const leave = () => {
      over = false;
      dragged = false;
      hover = null;
      el.dataset.hover = "";
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("pointerleave", leave);
    };
  }, [pts, size]);

  return (
    <canvas
      ref={cv}
      className={["igl-globe", className].filter(Boolean).join(" ")}
      data-interactive={interactive || undefined}
      style={{ width: size, height: size }}
      // A picture: the place list beside it names the same places, and is the way in.
      aria-hidden="true"
    />
  );
}
