"use client";

// A titled row of cards by theme (#23), after the reference's "Founders corner": its title and one
// line saying what it holds at the left, previous and next at the right. One scroller serves every
// width: a desktop shows three cards and pages by three with the buttons; a phone swipes, the next
// card peeking in. Snap points keep a card whole; the buttons say when there is nothing further
// that way. "See all" leads to the theme's own page.
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { command } from "@/components/log/controls";
import { cn } from "@/lib/utils";

export function ThemeRow({
  id,
  title,
  purpose,
  href,
  children,
}: {
  id: string;
  title: string;
  /** What the row holds, in one line. */
  purpose: string;
  href?: string;
  children: ReactNode;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const read = () =>
      setEdge({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 4 });
    read();
    el.addEventListener("scroll", read, { passive: true });
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => {
      el.removeEventListener("scroll", read);
      watch.disconnect();
    };
  }, []);
  const page = (d: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: d * el.clientWidth, behavior: still ? "auto" : "smooth" });
  };
  const round = "grid size-10 place-items-center rounded-full border border-rule text-ink transition-colors duration-(--motion-fast) hover:border-ink disabled:cursor-default disabled:text-ink-3 disabled:hover:border-rule";

  return (
    <section aria-labelledby={`${id}-title`} className="flex min-w-0 flex-col" data-slot="theme-row">
      <div className="flex items-end justify-between gap-6">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="text-[1.375rem] leading-7 font-semibold tracking-[-0.015em] text-ink">
            {title}
          </h2>
          <p className="mt-1 max-w-[64ch] text-[0.9375rem] leading-[1.375rem] text-ink-2">{purpose}</p>
        </div>
        <div className="flex flex-none items-center gap-2">
          {/* previous and next only when there is somewhere to go */}
          {href && (
            <Link href={href} className={cn(command, "max-sm:hidden")}>
              See all
            </Link>
          )}
          <button type="button" className={cn(round, "max-md:hidden", edge.start && edge.end && "hidden")} onClick={() => page(-1)} disabled={edge.start} aria-label={`Previous in ${title}`}>
            <ArrowLeft aria-hidden className="size-[18px]" strokeWidth={1.75} />
          </button>
          <button type="button" className={cn(round, "max-md:hidden", edge.start && edge.end && "hidden")} onClick={() => page(1)} disabled={edge.end} aria-label={`Next in ${title}`}>
            <ArrowRight aria-hidden className="size-[18px]" strokeWidth={1.75} />
          </button>
        </div>
      </div>
      <ul
        ref={track}
        aria-label={title}
        className="theme-track mt-5 grid snap-x snap-mandatory auto-cols-[82%] grid-flow-col gap-5 overflow-x-auto pb-1 sm:auto-cols-[calc((100%-20px)/2)] lg:auto-cols-[calc((100%-48px)/3)] lg:gap-6"
      >
        {children}
      </ul>
      {href && (
        <Link href={href} className={cn(command, "mt-4 self-start sm:hidden")}>
          See all
        </Link>
      )}
    </section>
  );
}

export function RowItem({ children }: { children: ReactNode }) {
  return <li className="flex min-w-0 snap-start">{children}</li>;
}
