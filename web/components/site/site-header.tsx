// The masthead, rebuilt on the owner's review of 2026-11-28 ("the header looks a bit AI-esque";
// his reference: Jack & Jill's About page, via Mobbin; also seen there: Headspace, Mixpanel and
// Sana's quiet headers). The brand at the far left (the logo slot, components/site/brand.tsx);
// the destinations centred in a calm sans, the current one held in a soft pill; at the far right
// only what a visitor acts on: search and the theme switch, as pills. Generous air, no rule
// beneath, no status text, no tagline, nothing in monospace or uppercase. The sources' status
// lives in the footer (components/site/site-footer.tsx); the tagline is the first page's title.
//
// Phones: the brand with search and the theme switch on one row, the destinations on a second.
// Pages with the bottom tab bar (`tabBar`: the Feed, search and lookup) leave that second row
// out on phones and tablets, because the tab bar already carries the destinations there.
import { ViewTransition } from "react";
import { Search } from "lucide-react";
import Link from "next/link";

import { ThemeSwitch } from "@/components/bencho-pro/theme-switch";
import { Brand } from "@/components/site/brand";
import { PrimaryNav, type Destination } from "@/components/site/primary-nav";
import { SearchField } from "@/components/site/search-field";
import { cn } from "@/lib/utils";

export function SiteHeader({
  current,
  tabBar = false,
}: {
  /** Which destination this page is. */
  current?: Destination;
  /** The page shows the bottom tab bar below 1024px, which then carries the destinations. */
  tabBar?: boolean;
}) {
  return (
    // Named, so the masthead holds still while the page under it changes.
    <ViewTransition name="site-header" default="none">
      <header>
        <div className="mx-auto grid max-w-[1240px] grid-cols-[1fr_auto] items-center gap-4 px-4 pt-4 pb-2 sm:px-6 md:grid-cols-[1fr_auto_1fr] md:py-5 lg:px-10">
          <Brand className="justify-self-start" />
          <PrimaryNav current={current} className="hidden md:block" />
          <div className="flex items-center gap-2 justify-self-end">
            <div className="hidden md:block">
              <SearchField />
            </div>
            <Link
              href="/search"
              aria-label="Search"
              className="grid size-10 place-items-center rounded-full bg-surface text-ink-2 transition-colors duration-(--motion-fast) hover:text-ink md:hidden"
            >
              <Search aria-hidden className="size-[18px]" strokeWidth={1.75} />
            </Link>
            <ThemeSwitch />
          </div>
        </div>
        {/* Phones and tablets: the destinations on a row of their own. */}
        <div
          className={cn(
            "mx-auto max-w-[1240px] px-4 pb-1 sm:px-6 md:hidden",
            tabBar && "max-lg:hidden",
          )}
        >
          <PrimaryNav current={current} />
        </div>
      </header>
    </ViewTransition>
  );
}
