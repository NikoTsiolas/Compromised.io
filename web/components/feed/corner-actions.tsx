"use client";

// A post's secondary actions, folded into its top-right corner (#19). Adapted from the Bencho
// "Action node" block (MIT, Copyright (c) 2026 Lorenzo Cabra; full notice in
// web/licenses/bencho-mit.txt); its comments are kept below where the code they describe is kept.
//
// The owner, 2026-11-28: "if they hover over the post there should be options that pop up like
// this" and "then when hovered on, the options appear like this". Kept from the block: the
// buttons start hidden behind the card at its corner and travel out along a path struck from the
// card's own outline, each on its own spring (the block's springOf and useSpring), opening one
// after another and folding back in reverse; a hit pad over the air between the card and the
// buttons, so they can be reached; out of the tab order while folded. Changed for Compromised:
//  - the path runs along the post's top edge to the left of the corner, above the post's headline,
//    rather than round the corner and down the right edge, so the fan stays inside the centre
//    column (never under the right column); since 2026-12-01 it holds Show only and Copy link,
//    Watch, Share and Details being words at the post's foot;
//  - keyboard focus anywhere in the post opens it too;
//  - only from 1024px on a pointer that hovers: on touch and narrow screens the post's "more"
//    disc opens the same actions as a menu (components/bencho-pro/source-card), and every action
//    has another route (the details on the incident's page, the sidebar's company list, the
//    address bar);
//  - a modest spring (bounce 20, the block's default), and none under reduced motion.
/* ══ Action node ══════════════════════════════════════════
   A card for one step of an automation, with its controls
   folded into the corner until you want them.

   ── THEY COME OUT OF THE CORNER, THEY DO NOT ARRIVE AT IT ─
   The reflex is to fade a toolbar in above the card, and it
   is wrong in a way that is easy to miss: a control that
   fades in has no relationship to the thing it controls. It
   could belong to anything. These are drawn on an arc struck
   from the card's own top-right corner, they start AT that
   corner with no radius and no size, and they travel out
   along it — so the card is visibly where they came from and
   the corner is visibly what they are attached to. */
import { Filter, Link2, ListTree, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import "./corner-actions.css";

export type CornerAction = {
  id: string;
  label: string;
  icon: "details" | "company" | "link";
  pressed?: boolean;
  onSelect?: () => void;
  href?: string;
};

const ICONS: Record<CornerAction["icon"], LucideIcon> = {
  details: ListTree,
  company: Filter,
  link: Link2,
};

/* the button and half of it. Everything else that has a size
   is measured off this one — the spacing, the hiding place,
   the air the block keeps — so the buttons grow by changing
   this number and nothing else. */
const DOT = 32;
const R = DOT / 2;

/* centre to centre along the path. A real distance rather
   than an angle, which is the point of laying these out by
   arc length: twelve pixels of air between two buttons is
   twelve pixels whatever the corner is doing. (Compromised: 8.) */
const SPACING = DOT + 8;
/* the post's own corner (source-card.css) and the air between it and the fan */
const CORNER = 20;
const GAP = 6;

/* the beat between one button and the next, at the top of the
   range. 90ms is about as long as a cascade can be before the
   last one reads as late rather than as following. (Compromised:
   the block's default stagger, 55, of that.) */
const BEAT = 90 * 0.55;

/* ── how springy ────────────────────────────────────────────
   Both ends have to be usable, which is what fixes the range:
   at 0 it is slow and heavy and still arrives, at 100 it is
   quick with a visible overshoot, and nowhere in between does
   it ring for longer than it takes to read.
     0   → zeta ~0.85, heavy, arrives without a ring
     50  → zeta ~0.41
     100 → zeta ~0.20, lively, two visible rebounds */
const springOf = (tune: number) => ({
  /* stiffness: how hard it is pulled toward the target */
  k: 0.08 + (tune / 100) * 0.16,
  /* decay, per frame: how much of the velocity survives */
  d: 0.62 + (tune / 100) * 0.2,
});
const BOUNCE = 20;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/* Units matter. The snap threshold is absolute, so a caller
   works in pixels or in 0..100 — a spring driven over 0..1
   would be "settled" before it had visibly moved. */
function useSpring(target: number, tune = 50, instant = false) {
  const [at, setAt] = useState(target);
  const cur = useRef(target);
  const vel = useRef(0);
  const raf = useRef(0);

  useEffect(() => {
    if (instant) {
      cur.current = target;
      vel.current = 0;
      raf.current = requestAnimationFrame(() => setAt(target));
      return () => cancelAnimationFrame(raf.current);
    }
    const { k, d } = springOf(tune);
    let prev = 0;
    const tick = (t: number) => {
      const dt = prev ? clamp((t - prev) / 16.67, 0, 2.5) : 1;
      prev = t;
      vel.current += (target - cur.current) * k * dt;
      vel.current *= Math.pow(d, dt);
      cur.current += vel.current * dt;
      if (Math.abs(target - cur.current) < 0.02 && Math.abs(vel.current) < 0.02) {
        cur.current = target;
        vel.current = 0;
        setAt(target);
        raf.current = 0;
        return;
      }
      setAt(cur.current);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, [target, tune, instant]);

  return at;
}

/* Read once, the way the wheel and the pill nav do. A
   preference, not a live input. */
const stillness = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* ── where they hide, and it has to be PROVABLY inside ─────
   A point on the card's diagonal, far enough in that a whole
   button fits behind the card with nothing showing past the
   corner. corner >= R + 2, so the corner's own centre is the
   answer: it is `corner` from both edges and from the arc, so a
   button there is at least R inside everything. */
const hideAt = (corner: number) =>
  corner >= R + 2
    ? corner * Math.SQRT2
    : Math.max(R * Math.SQRT2 + 2, corner * Math.SQRT2 + corner + 2);

export function CornerActions({
  actions,
  label,
  children,
}: {
  actions: CornerAction[];
  /** Names the group of actions for screen readers. */
  label: string;
  children: ReactNode;
}) {
  const n = Math.min(4, actions.length);
  const [still, setStill] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- a preference read once, after hydration
  useEffect(() => setStill(stillness()), []);

  /* ── open, and then open PER BUTTON ─────────────────────
     `on` is the pointer (or focus). `lit` is what each spring is
     aiming at, which is the same thing a moment later — and the
     moment is the stagger. Kept as four flags rather than as a
     count, so the reverse fold is the same mechanism read
     backwards rather than a second one. */
  const [on, setOn] = useState(false);
  const [lit, setLit] = useState([false, false, false, false]);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    const gap = still ? 0 : BEAT;
    for (let i = 0; i < 4; i += 1) {
      /* opening runs first to last; closing runs last to
         first, so the fan folds back into the corner in the
         order it came out of it */
      const place = on ? i : n - 1 - i;
      const at = gap * place;
      const set = () =>
        setLit((prev) => {
          if (prev[i] === on) return prev;
          const next = [...prev];
          next[i] = on;
          return next;
        });
      timers.current.push(window.setTimeout(set, Math.max(0, at)));
    }
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [on, n, still]);

  /* Four, always, whatever the count says: a hook cannot be
     drawn conditionally and a spring nobody reads costs a
     number that never moves. */
  const p0 = useSpring(lit[0] ? 100 : 0, BOUNCE, still);
  const p1 = useSpring(lit[1] ? 100 : 0, BOUNCE, still);
  const p2 = useSpring(lit[2] ? 100 : 0, BOUNCE, still);
  const p3 = useSpring(lit[3] ? 100 : 0, BOUNCE, still);
  const progress = [p0, p1, p2, p3];

  /* ── where each button ends up ──────────────────────────
     (Compromised: along the card's top edge, offset above it by
     the gap and a button's half, starting just left of the
     corner's curve and running left: inside the column, clear
     of the corner's own buttons.) */
  const off = GAP + R;
  const spots = Array.from({ length: n }, (_, i) => ({
    x: -CORNER - R - 4 - i * SPACING,
    y: -off,
  }));
  /* the one place they all fold back to */
  const deep = hideAt(CORNER) / Math.SQRT2;
  const hid = { x: -deep, y: deep };

  /* ── the air between the card and the fan is a HOLE ─────
     Move the pointer from the card toward a button and it
     leaves the card on the way across — the fan folds itself
     away from under the cursor that was reaching for it. So
     the fan carries a hit area: the box its own buttons
     occupy, bled a little, live only while the fan is open. */
  const BLEED = 6;
  const box = spots.reduce(
    (b, s) => ({
      l: Math.min(b.l, s.x - R - BLEED),
      r: Math.max(b.r, s.x + R + BLEED),
      t: Math.min(b.t, s.y - R - BLEED),
      d: Math.max(b.d, s.y + R + BLEED),
    }),
    /* seeded on the anchor, so the pad reaches back to the card */
    { l: 0, r: 0, t: 0, d: 0 },
  );

  return (
    <div
      className="cact"
      data-on={on || undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && setOn(true)}
      /* ── `out` with a containment test, not `leave` ── */
      onPointerOut={(e) => {
        const to = e.relatedTarget as Node | null;
        if (!to || !e.currentTarget.contains(to)) setOn(false);
      }}
      onFocus={() => setOn(true)}
      onBlur={(e) => {
        const to = e.relatedTarget as Node | null;
        if (!to || !e.currentTarget.contains(to)) setOn(false);
      }}
    >
      {children}
      <div className="cact-fan" role="group" aria-label={label}>
        <i
          className="cact-reach"
          aria-hidden
          style={{ left: box.l, top: box.t, width: box.r - box.l, height: box.d - box.t }}
        />
        {actions.slice(0, n).map((a, i) => {
          const Icon = ICONS[a.icon];
          const u = clamp(progress[i] / 100, 0, 1.4);
          const spot = spots[i];
          /* ── out of the corner, in a straight line ───────
             From the hidden point to its place on the path, so
             the fan opens OUT of the corner. `u` is not clamped
             at 1, so the spring's overshoot carries each button a
             little past its place and back. */
          const put = (from: number, to: number) => from + (to - from) * u;
          const style = {
            width: DOT,
            height: DOT,
            marginTop: -R,
            marginLeft: -R,
            translate: `${put(hid.x, spot.x)}px ${put(hid.y, spot.y)}px`,
            /* barely any scale, and no fade at all: a thing being
               pushed out arrives at its full size a moment after
               it arrives at its place */
            "--pop": 0.82 + 0.18 * Math.min(u, 1),
            /* (Compromised, 2026-12-01: the post's words have no ground to hide the folded
               buttons behind, so a button wholly folded in is not drawn at all) */
            visibility: progress[i] <= 0.5 ? "hidden" : undefined,
          } as React.CSSProperties;
          const common = {
            className: "cact-act",
            "aria-label": a.label,
            title: a.label,
            /* hidden from the keyboard while it is folded away:
               a control you cannot see should not be the next
               thing tab lands on */
            tabIndex: on ? 0 : -1,
            style,
          };
          return a.href ? (
            <Link key={a.id} href={a.href} {...common}>
              <Icon aria-hidden size={15} strokeWidth={2} />
            </Link>
          ) : (
            <button key={a.id} type="button" aria-pressed={a.pressed} onClick={a.onSelect} {...common}>
              <Icon aria-hidden size={15} strokeWidth={2} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
