"use client";
// The site's top bar (every page since 2026-12-03), as Figma concept A draws it for Home (after the Quartz web home): the menu icon at the
// left (it opens the site's menu sheet), the Compromised mark centred, then search, the account
// and one dark button: "Your services", or "Pick your services" before any are chosen. The button
// opens the service picker (home-experience.tsx listens for the event). Phones keep the menu,
// the mark, search and account; the button's place there is the strip's own "+ Add". Below 260px
// (a phone at 200% zoom) the account icon steps aside; the menu sheet carries it at its foot.
import { Menu, Search, UserRound } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";

import { PhoneMenu } from "@/components/shell/phone-menu";
import { Brand } from "@/components/site/brand";
import type { Place } from "@/lib/nav";
import { useWatchlist } from "@/lib/watchlist";

export const PICK_EVENT = "compromised:pick-services";

/** Asks Home to open its picker; true when Home took it (its listener cancels the event). */
export function openPicker(): boolean {
  const asked = new Event(PICK_EVENT, { cancelable: true });
  window.dispatchEvent(asked);
  return asked.defaultPrevented;
}
const noop = () => () => {};

export function TopBar({ profile, signedIn, current, back }: { profile: ReactNode; signedIn: boolean; current?: Place; /** An inner page's way back, beside the menu icon. */ back?: ReactNode }) {
  const kept = useWatchlist();
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const first = !signedIn && ready && kept.length === 0;
  const icon = "grid size-10 pointer-coarse:size-11 lg:size-9 place-items-center rounded-full text-(--c-ink) hover:bg-(--c-pic) [&>svg]:size-[18px]";
  return (
    <header className="sticky top-0 z-30 border-b border-(--c-rule) bg-(--c-bg)" data-slot="top-bar">
      <div className="grid h-14 grid-cols-[1fr_auto_1fr] items-center px-2 sm:px-4 lg:h-[76px] lg:pr-[31px] lg:pl-[32px]">
        {current === "home" && <h1 className="sr-only">Home</h1>}
        <div className="flex items-center gap-1 justify-self-start">
          <PhoneMenu
            current={current}
            profile={profile}
            trigger={
              <button type="button" aria-label="Menu" className={icon} data-slot="menu">
                <Menu aria-hidden className="size-5" strokeWidth={1.75} />
              </button>
            }
          />
          {back}
        </div>
        <Brand className="justify-self-center max-lg:scale-[0.72] lg:scale-[0.92]" />
        <nav aria-label="Account" className="flex items-center gap-2 justify-self-end lg:gap-[21px]">
          <Link href="/search" aria-label="Search" title="Search" className={icon}>
            <Search aria-hidden className="size-[19px]" strokeWidth={1.75} />
          </Link>
          <Link href={signedIn ? "/my-services" : "/sign-in"} aria-label={signedIn ? "Your account" : "Sign in"} title={signedIn ? "Your account" : "Sign in"} className={`${icon} max-[259px]:hidden`}>
            <UserRound aria-hidden className="size-[19px]" strokeWidth={1.75} />
          </Link>
          {current === "home" ? (
            // a link to the picker's own page, so a press before Home's script is ready (or
            // without script) still goes somewhere; once Home listens, it opens the side sheet
            // instead (the lead's UX pass, 2026-12-04: the first press did nothing)
            <Link
              href="/services"
              onClick={(e) => {
                if (!openPicker()) return;
                e.preventDefault();
              }}
              className="ml-2 inline-flex h-[38px] min-w-[150px] items-center justify-center rounded-[6px] bg-(--c-action) px-[15px] text-[13.5px] font-semibold text-(--c-bg) max-lg:hidden"
              data-slot="services-button"
            >
              {first ? "Pick your services" : "Your services"}
            </Link>
          ) : (
            <Link
              href="/my-services"
              aria-current={current === "my-services" ? "page" : undefined}
              className="ml-2 inline-flex h-[38px] min-w-[150px] items-center justify-center rounded-[6px] bg-(--c-action) px-[15px] text-[13.5px] font-semibold text-(--c-bg) max-lg:hidden"
              data-slot="services-button"
            >
              {first ? "Pick your services" : "Your services"}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
