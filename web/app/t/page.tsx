// The themes' own address (/t), which every theme sits under (baseline audit, 2026-12-02, #1: it
// was a bare 404). The six themes with their one-line purpose, as the menu has them.
import type { Metadata } from "next";

import { AppShell } from "@/components/shell/app-shell";
import { SearchBox, ThemeList } from "@/components/shell/not-found-view";

export const metadata: Metadata = { title: "Themes · Compromised" };

export default function Themes() {
  return (
    <AppShell>
      <div className="flex flex-col gap-10 pt-4 sm:pt-10">
        <div className="flex max-w-[60ch] flex-col">
          <h1 className="text-[30px] leading-[36px] font-bold tracking-[-0.025em] text-ink sm:text-[38px] sm:leading-[44px]">
            Themes
          </h1>
          <p className="mt-4 text-[17px] leading-[27px] text-ink-2">
            The incidents we track, grouped by what a reader would do about them.
          </p>
          <div className="mt-6">
            <SearchBox />
          </div>
        </div>
        <ThemeList headingId="themes-all" heading="Every theme" />
      </div>
    </AppShell>
  );
}
