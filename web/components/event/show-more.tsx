"use client";

// A long passage held to a few lines with "Show more" under it (#23), after the reference's
// Description. The button appears only when the text is really cut; without script the whole
// text shows.
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export function ShowMore({ children, lines = 5, className }: { children: ReactNode; lines?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setCut(el.scrollHeight > el.clientHeight + 1);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <div className={className}>
      <div
        ref={box}
        data-slot="show-more"
        data-open={open || undefined}
        style={open ? undefined : { WebkitLineClamp: lines }}
        className={cn(!open && "[display:-webkit-box] overflow-hidden [-webkit-box-orient:vertical]")}
      >
        {children}
      </div>
      {(cut || open) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="mt-2 text-[0.9375rem] leading-[1.375rem] font-medium text-ink underline decoration-rule underline-offset-4 hover:decoration-ink"
        >
          {open ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}
