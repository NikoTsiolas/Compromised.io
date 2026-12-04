// Home's frame (the home rebuild, 2026-12-03). The menu sits on the page's own ground at the left,
// with no panel or inset sheet: Home is one black (or white) room, the content set straight on
// it. The content runs to the window's right edge so the poster rows can bleed off it like film;
// every other section keeps a right margin. Fewer places show at once than the site menu's
// twelve: four, with the themes and the rest folded under "More" (Hick's law). Phones keep the
// site's bottom bar and its Menu sheet.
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
    "relative flex min-h-10 items-center gap-3 rounded-[10px] px-3 text-[0.9375rem] leading-5 transition-colors duration-(--motion-fast)",
    on ? "font-bold text-ink [&>svg]:text-(--c-red)" : "text-ink-2 hover:text-ink",
  );

export function HomeFrame({ status, children }: { status?: ReactNode; children: ReactNode }) {
  return (
    <div className="home-ground min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)]" data-slot="home-frame">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-[0.9375rem] font-medium text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to the page
      </a>
      <nav aria-label="Menu" className="sticky top-0 flex h-dvh flex-col gap-8 overflow-y-auto pt-7 pb-5 pl-5 pr-2 max-lg:hidden" data-slot="side-menu">
        <Brand className="px-3" />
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
      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="flex h-16 flex-none items-center justify-between gap-4 px-5 sm:px-8 lg:pt-4 lg:pr-12 lg:pl-12" data-slot="top-bar">
          <div className="flex min-w-0 items-center gap-3">
            <Brand className="lg:hidden" />
            <h1 className="sr-only">Home</h1>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden md:block">
              <SearchField />
            </div>
            <Link
              href="/search"
              aria-label="Search"
              title="Search"
              className="grid size-10 place-items-center rounded-full text-ink-2 transition-colors duration-(--motion-fast) hover:text-ink md:hidden"
            >
              <Search aria-hidden className="size-[18px]" strokeWidth={1.75} />
            </Link>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="w-full max-w-[1680px] flex-1 overflow-x-clip px-5 pt-4 pb-16 outline-none sm:px-8 lg:pt-6 lg:pr-0 lg:pl-12">
          {children}
        </main>
        <SiteFooter status={status} />
      </div>
      <BottomTabBar current="home" menu={<PhoneMenu current="home" profile={<Profile current="home" />} />} />
    </div>
  );
}
