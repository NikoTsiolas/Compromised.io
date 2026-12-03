// The left menu (#23), after Perplexity's (Mobbin: Perplexity web, Discover and its left
// navigation): a quiet column on its own light ground, an icon and a word per place, the place
// you are on held in the page's own ground, the themes under a small heading, and the profile at
// the foot. The owner, 2026-12-01: "we should have the menu on the left hand side similar to how
// Perplexity has theirs". The same list fills the phone's menu sheet.
import { BookOpenText, ChartNoAxesColumn, CircleUserRound, House, Info, ListChecks, Newspaper, UsersRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { THEMES, type Place } from "@/lib/nav";
import { cn } from "@/lib/utils";

const MAIN: { id: Place; label: string; href: string; Icon: LucideIcon }[] = [
  { id: "home", label: "Home", href: "/", Icon: House },
  { id: "everything", label: "Everything", href: "/everything", Icon: Newspaper },
];

const MORE: { id: Place; label: string; href: string; Icon: LucideIcon }[] = [
  { id: "my-services", label: "My services", href: "/my-services", Icon: ListChecks },
  { id: "teams", label: "Teams", href: "/teams", Icon: UsersRound },
  { id: "trends", label: "Trends", href: "/trends", Icon: ChartNoAxesColumn },
  { id: "terminology", label: "Terminology", href: "/terminology", Icon: BookOpenText },
  { id: "about", label: "About", href: "/about", Icon: Info },
];

const row = (on: boolean) =>
  cn(
    "flex min-h-10 items-center gap-3 rounded-[10px] px-3 text-[0.9375rem] leading-5 transition-colors duration-(--motion-fast)",
    on ? "bg-raised font-medium text-ink" : "text-ink-2 hover:text-ink",
  );

export function MenuList({ current }: { current?: Place }) {
  const item = (p: (typeof MAIN)[number]) => (
    <li key={p.id}>
      <Link href={p.href} aria-current={current === p.id ? "page" : undefined} className={row(current === p.id)}>
        <p.Icon aria-hidden className="size-[18px] flex-none" strokeWidth={1.75} />
        {p.label}
      </Link>
    </li>
  );
  return (
    <div className="flex flex-col gap-6">
      <ul className="flex flex-col gap-0.5">{MAIN.map(item)}</ul>
      <div className="flex flex-col gap-1.5">
        <p id="menu-themes" className="px-3 text-[0.8125rem] leading-[1.125rem] font-bold text-ink-3">
          Themes
        </p>
        <ul aria-labelledby="menu-themes" className="flex flex-col gap-0.5">
          {THEMES.map((t) => {
            const on = current === `theme:${t.id}`;
            return (
              <li key={t.id}>
                <Link href={`/t/${t.id}`} aria-current={on ? "page" : undefined} className={cn(row(on), "pl-[42px]")}>
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      <ul className="flex flex-col gap-0.5">{MORE.map(item)}</ul>
    </div>
  );
}

export function ProfileEntry({ current, signedIn }: { current?: Place; signedIn: boolean }) {
  const on = current === "account";
  return (
    <Link
      href={signedIn ? "/my-services#account" : "/sign-in"}
      aria-current={on ? "page" : undefined}
      className={row(on)}
    >
      <CircleUserRound aria-hidden className="size-[18px] flex-none" strokeWidth={1.75} />
      {signedIn ? "Your account" : "Sign in"}
    </Link>
  );
}

export function SideMenu({ current, profile }: { current?: Place; profile: ReactNode }) {
  return (
    // The ground runs the page's full height; the menu itself holds in view.
    <div className="bg-shell max-lg:hidden">
      <nav
        aria-label="Menu"
        className="sticky top-0 flex h-dvh flex-col justify-between overflow-y-auto px-3 pt-6 pb-4"
        data-slot="side-menu"
      >
        <MenuList current={current} />
        {profile}
      </nav>
    </div>
  );
}
