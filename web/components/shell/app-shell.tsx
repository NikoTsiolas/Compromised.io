// Every page's frame (#23): the left menu, the owner's lockup centred at the top over the
// content, search at the top right, and the content using the whole width beside the menu. The
// owner, 2026-12-01: "we're using about 75% of the screen", "the menu on the left hand side
// similar to how Perplexity has theirs", "the Compromised logo in the top middle". Phones: the
// lockup and search at the top, the menu as a bottom bar whose last item opens the whole list.
//
// Mobbin references: Perplexity web (Discover, a thread, the signed-out home: a light left rail
// of icon-and-word rows, its profile at the foot, content on the page's own ground) and
// Perplexity iOS (Discover's full-width posts, the bar at the foot).
import { Search } from "lucide-react";
import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";

import { BottomTabBar } from "@/components/bencho-pro/bottom-tab-bar";
import { ThemeSwitch } from "@/components/bencho-pro/theme-switch";
import { BackLink } from "@/components/shell/back-link";
import { CONTENT } from "@/components/shell/content";
import { PhoneMenu } from "@/components/shell/phone-menu";
import { Profile } from "@/components/shell/profile";
import { SideMenu } from "@/components/shell/side-menu";
import { Brand } from "@/components/site/brand";
import { SearchField } from "@/components/site/search-field";
import { SiteFooter } from "@/components/site/site-footer";
import type { Place } from "@/lib/nav";

export { CONTENT };

export function AppShell({
  current,
  status,
  children,
}: {
  current?: Place;
  /** The sources' status for the footer (streamed on real pages). */
  status?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      {/* the first stop for a keyboard: past the menu to the page (the baseline audit: 17 stops before content) */}
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-[0.9375rem] font-medium text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to the page
      </a>
      <SideMenu current={current} profile={<Profile current={current} />} />
      <div className="flex min-h-dvh min-w-0 flex-col">
        <ViewTransition name="site-header" default="none">
          <header className={`${CONTENT} grid grid-cols-[1fr_auto_1fr] items-center gap-4 pt-4 pb-2 lg:pt-6`}>
            {/* the way back from an inner page, across from search */}
            <BackLink current={current} />
            <Brand className="justify-self-center" />
            <div className="flex items-center gap-2 justify-self-end">
              <div className="hidden md:block">
                <SearchField />
              </div>
              <Link
                href="/search"
                aria-label="Search"
                title="Search"
                className="grid size-10 place-items-center rounded-full bg-raised text-ink-2 transition-colors duration-(--motion-fast) hover:text-ink md:hidden"
              >
                <Search aria-hidden className="size-[18px]" strokeWidth={1.75} />
              </Link>
              {/* on phones it lives in the menu sheet, so the lockup stays centred */}
              <div className="max-md:hidden">
                <ThemeSwitch />
              </div>
            </div>
          </header>
        </ViewTransition>
        {/* the reading sheet: the page's own ground under the content and the footer */}
        <div className="sheet flex flex-1 flex-col">
          <main id="main" tabIndex={-1} className={`${CONTENT} flex-1 pt-4 pb-10 outline-none lg:pt-8`}>
            {children}
          </main>
          <SiteFooter status={status} />
        </div>
      </div>
      <BottomTabBar
        current={current}
        menu={<PhoneMenu current={current} profile={<Profile current={current} />} />}
      />
    </div>
  );
}
