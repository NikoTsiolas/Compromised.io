"use client";
// A story card develops as it comes into view on Home (the Home prototype, 2026-12-03; the owner:
// "cool animations on each post"). Adapted from the Bencho "Load cards" block (load-cards, Bencho
// Pro licence, see README.md): used here, never redistributed. Kept: the card eases in out of a
// blur, up a few pixels and a hair small, and its parts come into focus in turn on the same soft
// out curve. Changed: no blur (nothing on the site blurs); it plays once, when the card first reaches the screen (an
// IntersectionObserver), not on a timer; no skeleton bars and no running light (nothing loops);
// parts mark themselves with `data-develop`; under reduced motion, or before the script runs,
// the card is simply there.
import { useEffect, useRef, useState, type ReactNode } from "react";

import "./develop.css";

export function Develop({
  children,
  className,
  as: Tag = "div",
  ...rest
}: { children: ReactNode; className?: string; as?: "div" | "li" | "article" } & Record<`aria-${string}` | `data-${string}`, string | boolean | undefined>) {
  const ref = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<"still" | "out" | "in">("still");
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // a card already on screen when the page opens is not hidden and shown again
    const box = el.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) return;
    setPhase("out");
    const io = new IntersectionObserver(
      ([row]) => {
        if (!row.isIntersecting) return;
        setPhase("in");
        io.disconnect();
      },
      // it plays as the card nears the screen, so it is never pale while on it (the lead's
      // review, 2026-12-03: a row was still washed out once fully in view)
      { rootMargin: "0px 0px 25% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref as never} {...rest} className={`dev ${className ?? ""}`} data-phase={phase}>
      {children}
    </Tag>
  );
}
