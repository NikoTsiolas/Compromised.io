"use client";
// Home's top bar, as Figma concept A draws it (after the Quartz web home): the menu icon at the
// left (it opens the site's menu sheet), the Compromised mark centred, then search, the account
// and one dark button: "Your services", or "Pick your services" before any are chosen. The button
// opens the service picker (home-experience.tsx listens for the event). Phones keep the menu,
// the mark, search and account; the button's place there is the strip's own "+ Add".
import { Menu, Search, UserRound } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";

import { PhoneMenu } from "@/components/shell/phone-menu";
import { Brand } from "@/components/site/brand";
import { useWatchlist } from "@/lib/watchlist";

export const PICK_EVENT = "compromised:pick-services";
const noop = () => () => {};

export function TopBar({ profile, signedIn }: { profile: ReactNode; signedIn: boolean }) {
  const kept = useWatchlist();
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const first = !signedIn && ready && kept.length === 0;
  const icon = "grid size-9 place-items-center rounded-full text-(--qz-ink) hover:bg-(--qz-pic) [&>svg]:size-[18px]";
  return (
    <header className="sticky top-0 z-30 border-b border-(--qz-rule) bg-(--qz-bg)" data-slot="top-bar">
      <div className="grid h-14 grid-cols-[1fr_auto_1fr] items-center px-2 sm:px-4 lg:h-[76px] lg:pr-[31px] lg:pl-[32px]">
        <h1 className="sr-only">Home</h1>
        <div className="justify-self-start">
          <PhoneMenu
            current="home"
            profile={profile}
            trigger={
              <button type="button" aria-label="Menu" className={icon} data-slot="menu">
                <Menu aria-hidden className="size-5" strokeWidth={1.75} />
              </button>
            }
          />
        </div>
        <Brand className="justify-self-center max-lg:scale-[0.72] lg:scale-[0.92]" />
        <nav aria-label="Account" className="flex items-center gap-2 justify-self-end lg:gap-[21px]">
          <Link href="/search" aria-label="Search" title="Search" className={icon}>
            <Search aria-hidden className="size-[19px]" strokeWidth={1.75} />
          </Link>
          <Link href={signedIn ? "/my-services" : "/sign-in"} aria-label={signedIn ? "Your account" : "Sign in"} title={signedIn ? "Your account" : "Sign in"} className={icon}>
            <UserRound aria-hidden className="size-[19px]" strokeWidth={1.75} />
          </Link>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(PICK_EVENT))}
            className="ml-2 h-[38px] min-w-[150px] rounded-[6px] bg-[#0e1117] px-[15px] text-[13.5px] font-semibold text-white max-lg:hidden"
            data-slot="services-button"
          >
            {first ? "Pick your services" : "Your services"}
          </button>
        </nav>
      </div>
    </header>
  );
}
