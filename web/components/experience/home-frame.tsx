// Home's frame in the prototype of 2026-12-03 (branch claude/home-experience, not yet picked by
// the owner). The owner pointed at the shadcn block `sidebar-08` as "really clean": an inset
// sidebar on the desk, a thin top bar, a row of three boxes and one large area. This is that
// layout drawn with this project's own tokens and parts, not the block's code: the sidebar is the
// desk itself (no panel of its own), the content is one raised sheet inset from the window's
// edges, and the bar across its top holds where you are and search. Fewer places show at once
// than the site menu's twelve: four, with the themes and the rest folded under "More" (Hick's
// law). Phones keep the site's bottom bar and its Menu sheet.
//
// Mobbin references: Expensify web Home (to-dos as widgets at the top of one sheet), Revolut web
// Home (a row of panels on the page's ground under a thin bar), Contra web (one column of posts).
import { BookOpenText, ChartNoAxesColumn, ChevronRight, House, Info, ListChecks, Newspaper, Search, UsersRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { BottomTabBar } from "@/components/bencho-pro/bottom-tab-bar";
import { ThemeSwitch } from "@/components/bencho-pro/theme-switch";
import { PhoneMenu } from "@/components/shell/phone-menu";
import { Profile } from "@/components/shell/profile";
import { Brand } from "@/components/site/brand";
import { SearchField } from "@/components/site/search-field";
import { SiteFooter } from "@/components/site/site-footer";
import { THEMES } from "@/lib/nav";
import { cn } from "@/lib/utils";

const MAIN: { href: string; label: string; Icon: LucideIcon; on?: boolean }[] = [
  { href: "/", label: "Home", Icon: House, on: true },
  { href: "/everything", label: "Everything", Icon: Newspaper },
  { href: "/my-services", label: "My services", Icon: ListChecks },
  { href: "/trends", label: "Trends", Icon: ChartNoAxesColumn },
];

const MORE: { href: string; label: string; Icon: LucideIcon }[] = [
  { href: "/teams", label: "Teams", Icon: UsersRound },
  { href: "/terminology", label: "Terminology", Icon: BookOpenText },
  { href: "/about", label: "About", Icon: Info },
];

const row = (on = false) =>
  cn(
    "flex min-h-9 items-center gap-3 rounded-[10px] px-2.5 text-[0.9375rem] leading-5 transition-colors duration-(--motion-fast)",
    on ? "bg-raised font-medium text-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--c-ink)_8%,transparent)]" : "text-ink-2 hover:bg-[color-mix(in_srgb,var(--c-ink)_5%,transparent)] hover:text-ink",
  );

export function HomeFrame({ status, children }: { status?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]" data-slot="home-frame">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-[0.9375rem] font-medium text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to the page
      </a>
      <nav aria-label="Menu" className="sticky top-0 flex h-dvh flex-col gap-6 overflow-y-auto px-3 pt-5 pb-4 max-lg:hidden" data-slot="side-menu">
        <Brand className="px-2.5" />
        <ul className="flex flex-col gap-0.5">
          {MAIN.map(({ href, label, Icon, on }) => (
            <li key={href}>
              <Link href={href} aria-current={on ? "page" : undefined} className={row(on)}>
                <Icon aria-hidden className="size-[18px] flex-none" strokeWidth={1.75} />
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <details className="group" data-slot="menu-more">
          <summary className={cn(row(), "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
            <ChevronRight aria-hidden className="size-[18px] flex-none transition-transform duration-(--motion-base) group-open:rotate-90" strokeWidth={1.75} />
            More
          </summary>
          <p id="more-themes" className="mt-3 px-2.5 text-[0.75rem] leading-4 font-bold text-ink-3">
            Themes
          </p>
          <ul aria-labelledby="more-themes" className="mt-1 flex flex-col gap-0.5">
            {THEMES.map((t) => (
              <li key={t.id}>
                <Link href={`/t/${t.id}`} className={cn(row(), "pl-[42px]")}>
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="mt-3 flex flex-col gap-0.5">
            {MORE.map(({ href, label, Icon }) => (
              <li key={href}>
                <Link href={href} className={row()}>
                  <Icon aria-hidden className="size-[18px] flex-none" strokeWidth={1.75} />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </details>
        <div className="mt-auto flex flex-col gap-2">
          <Profile current="home" />
          <div className="px-2.5">
            <ThemeSwitch />
          </div>
        </div>
      </nav>
      {/* the inset: one sheet on the desk, a few pixels in from the window's edges */}
      <div className="sheet flex min-h-dvh min-w-0 flex-col rounded-none lg:m-2 lg:ml-0 lg:min-h-[calc(100dvh-16px)] lg:rounded-[18px] lg:shadow-[0_1px_3px_color-mix(in_srgb,var(--c-ink)_8%,transparent)]">
        <header className="flex h-14 flex-none items-center justify-between gap-4 border-b border-rule px-4 sm:px-6 lg:px-8" data-slot="top-bar">
          <div className="flex min-w-0 items-center gap-3">
            <Brand className="lg:hidden" />
            <p className="text-[0.9375rem] leading-5 font-medium text-ink max-lg:sr-only">Home</p>
          </div>
          <div className="flex items-center gap-2">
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
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1180px] flex-1 px-4 pt-5 pb-10 outline-none sm:px-6 lg:px-8 lg:pt-7">
          {children}
        </main>
        <SiteFooter status={status} />
      </div>
      <BottomTabBar current="home" menu={<PhoneMenu current="home" profile={<Profile current="home" />} />} />
    </div>
  );
}
