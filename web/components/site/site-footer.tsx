// The site footer (#18): the brand and the tagline, how the sources are doing, and the pages a
// reader looks for last. The sources' status moved here from the masthead on the owner's review
// of 2026-11-28 (the header should carry only what a visitor acts on); the Feed's "Source status"
// widget lists each source. On pages with the bottom tab bar it keeps clear of the bar.
import type { ReactNode } from "react";
import Link from "next/link";

import { Brand } from "@/components/site/brand";
import { BRAND } from "@/lib/brand";

export function SiteFooter({
  status,
}: {
  /** The ingestion indicator (components/ingestion-status.tsx), streamed on real pages. */
  status?: ReactNode;
}) {
  return (
    <footer className="mt-8 border-t border-rule">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-6 px-4 pt-8 pb-28 sm:px-6 md:flex-row md:items-start md:justify-between lg:px-10 lg:pb-12">
        <div className="flex flex-col gap-1.5">
          <Brand />
          <p className="text-[14px] leading-5 text-ink-2">{BRAND.tagline}.</p>
          {status && <div className="mt-2" data-slot="sources-status">{status}</div>}
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[14px] leading-5 text-ink-2">
            {[
              ["How we score", "/how-we-score"],
              ["Feed", "/feed"],
              ["Lookup", "/lookup"],
              ["Search", "/search"],
            ].map(([label, href]) => (
              <li key={href}>
                <Link href={href} className="underline-offset-4 hover:text-ink hover:underline">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
