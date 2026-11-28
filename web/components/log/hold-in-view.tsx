"use client";

// A side column that holds in view while the posts scroll (#19, the owner: "the left side column
// stays but the right doesn't"). From 1024px it is sticky: a column shorter than the window holds
// 16px from the top; a taller one scrolls with the page until its bottom meets the window's
// bottom, then holds there, so nothing in it is cut off, nothing scrolls inside it, and a chart's
// tooltip can reach past it. The offset is measured, because CSS cannot know the column's height.
import { useLayoutEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";

const GAP = 16;

export function HoldInView({
  slot,
  className,
  children,
}: {
  slot: string;
  className?: string;
  children: ReactNode;
}) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = el.current;
    if (!box) return;
    const fit = () => {
      const top = Math.min(GAP, window.innerHeight - box.offsetHeight - GAP);
      box.style.setProperty("--hold-top", `${top}px`);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    window.addEventListener("resize", fit);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);
  return (
    <div
      ref={el}
      data-slot={slot}
      className={cn("min-w-0 lg:sticky lg:top-(--hold-top,16px) lg:self-start", className)}
    >
      {children}
    </div>
  );
}
