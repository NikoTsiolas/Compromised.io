// What a reader sees at an address that leads nowhere (the baseline audit of 2026-12-02, #1: the
// framework's bare "404" on white, with no menu, no way back and no dark mode). Inside the shell,
// so the menu, the way back, search and the theme switch are all there; then one plain sentence,
// a search field, Home, and the themes with their one-line purpose, so the page is a place to go
// on from rather than a dead end. Also the themes index (/t), which is the same list.
import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { command, field, primary } from "@/components/log/controls";
import { THEMES } from "@/lib/nav";

export function ThemeList({ headingId, heading }: { headingId: string; heading: string }) {
  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <h2 id={headingId} className="text-[17px] leading-6 font-bold text-ink">
        {heading}
      </h2>
      <ul className="mt-3 grid grid-cols-1 border-t border-rule sm:grid-cols-2 sm:gap-x-8" data-slot="themes">
        {THEMES.map((t) => (
          <li key={t.id} className="border-b border-rule">
            <Link
              href={`/t/${t.id}`}
              className="group flex min-h-[72px] items-start justify-between gap-4 py-4"
            >
              <span className="flex flex-col gap-1">
                <span className="text-[16px] leading-[22px] font-bold text-ink group-hover:underline group-hover:underline-offset-4">
                  {t.label}
                </span>
                <span className="text-[14px] leading-5 text-ink-2">{t.purpose}</span>
              </span>
              <ArrowRight
                aria-hidden
                className="mt-0.5 size-[18px] flex-none text-ink-3 transition-transform duration-(--motion-fast) group-hover:translate-x-0.5 group-hover:text-ink"
                strokeWidth={1.75}
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SearchBox({ label = "Search incidents" }: { label?: string }) {
  return (
    <form action="/search" role="search" aria-label={label} className="flex gap-2">
      <div className="relative min-w-0 flex-1">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-3"
          strokeWidth={1.75}
        />
        <input
          name="q"
          type="search"
          maxLength={200}
          aria-label={label}
          placeholder="A company or an app"
          className={`${field} search-field pl-10`}
        />
      </div>
      <button type="submit" className={primary}>
        Search
      </button>
    </form>
  );
}

export function NotFoundView({
  title,
  children,
  slot = "not-found",
}: {
  title: string;
  /** One or two plain sentences: what happened and what to do. */
  children: ReactNode;
  slot?: string;
}) {
  return (
    <div
      className="grid grid-cols-1 gap-x-16 gap-y-12 pt-4 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
      data-slot={slot}
    >
      <div className="flex max-w-[60ch] flex-col">
        <h1 className="text-[30px] leading-[36px] font-bold tracking-[-0.025em] text-balance text-ink sm:text-[38px] sm:leading-[44px]">
          {title}
        </h1>
        <div className="mt-4 flex flex-col gap-3 text-[17px] leading-[27px] text-ink-2">{children}</div>
        <div className="mt-8">
          <SearchBox />
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/" className={command}>
            Go to Home
          </Link>
          <Link href="/everything" className={command}>
            See every incident
          </Link>
        </div>
      </div>
      <ThemeList headingId="not-found-themes" heading="Or look through a theme" />
    </div>
  );
}
