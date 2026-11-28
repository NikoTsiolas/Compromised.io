"use client";

// A post's secondary actions, folded into its top-right corner (#19). Adapted from the Bencho
// "Action node" block (MIT, Copyright (c) 2026 Lorenzo Cabra; full notice in
// web/licenses/bencho-mit.txt); its comments are kept below where the code they describe is kept.
//
// The owner, 2026-11-28: "then when hovered on, the options appear like this". Kept: the buttons
// ride an arc struck from the card's own corner, start hidden behind the card at that corner and
// travel out along it, open one after another and fold back in reverse; a hit pad over the air
// between the card and the buttons so they can be reached; keyboard focus inside the post opens
// them too, and they are out of the tab order while folded. Changed: our ease-out instead of
// the block's spring (no overshoot), 32px discs so the fan fits the 40px gutter beside the
// centre column, and only from 1024px on a pointer that hovers: on touch and narrow screens the
// post's "more" disc opens the same actions as a menu (components/bencho-pro/source-card).
// What is in the fan is only what is not already on the post's face: Watch and Share are on the
// card, the incident's page is its name; so Details and "More about <company>".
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
import { ListTree, Search } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import "./corner-actions.css";

export type CornerAction = {
  id: string;
  label: string;
  icon: "details" | "search";
  pressed?: boolean;
  onSelect?: () => void;
  href?: string;
};

const ICONS = { details: ListTree, search: Search };

/* the button and half of it. Everything else that has a size
   is measured off this one — the spacing, the hiding place,
   the air the block keeps — so the buttons grow by changing
   this number and nothing else. */
const DOT = 32;
const R = DOT / 2;

/* centre to centre along the path. A real distance rather
   than an angle, which is the point of laying these out by
   arc length: twelve pixels of air between two buttons is
   twelve pixels whatever the corner is doing. */
const SPACING = DOT + 12;
/* the post's own corner (source-card.css) and the air between it and the fan */
const CORNER = 20;
const GAP = 8;
/* the beat between one button and the next. 90ms is about as
   long as a cascade can be before the last one reads as late
   rather than as following. (Compromised: 60.) */
const BEAT = 60;

/* ── they ride the card's OWN corner, offset ───────────────
   The path is the card's outline pushed out by a constant
   distance: straight along the top edge, round the corner on
   an arc concentric with it, straight down the right edge.
   Buttons are placed by how far along that path they are.

   `s` is arc length measured from where the corner arc meets
   the top edge, so the corner occupies 0..len and anything
   outside that has run onto a straight. */
function ride(s: number, corner: number, off: number) {
  const arc = Math.max(0.001, corner + off);
  const len = (arc * Math.PI) / 2;
  if (s <= 0) return { x: -corner + s, y: -off };
  if (s >= len) return { x: off, y: corner + (s - len) };
  const th = Math.PI / 2 - s / arc;
  return { x: -corner + arc * Math.cos(th), y: corner - arc * Math.sin(th) };
}

/* ── where they hide, and it has to be PROVABLY inside ─────
   A point on the card's diagonal, far enough in that a whole
   button fits behind the card with nothing showing past the
   corner. */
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
  const [on, setOn] = useState(false);
  const n = actions.length;

  /* Centred on the corner's midpoint and spread by arc
     length, so the fan is symmetrical about the diagonal
     however many are on it. */
  const off = GAP + R;
  const mid = ((CORNER + off) * Math.PI) / 4;
  const spots = actions.map((_, i) => ride(mid + (i - (n - 1) / 2) * SPACING, CORNER, off));
  const deep = hideAt(CORNER) / Math.SQRT2;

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
        {actions.map((a, i) => {
          const Icon = ICONS[a.icon];
          /* opening runs first to last; closing runs last to
             first, so the fan folds back into the corner in the
             order it came out of it */
          // (under reduced motion the stylesheet drops the transition, delay and all)
          const delay = (on ? i : n - 1 - i) * BEAT;
          const spot = spots[i];
          const style = {
            width: DOT,
            height: DOT,
            marginTop: -R,
            marginLeft: -R,
            translate: on ? `${spot.x}px ${spot.y}px` : `${-deep}px ${deep}px`,
            transitionDelay: `${delay}ms`,
          };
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
