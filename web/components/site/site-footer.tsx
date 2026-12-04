// The site footer, in Home's language (2026-12-03): one hairline, the mark and the tagline, how
// the sources are doing, the places a reader looks for last, and the theme switch (the one place
// it lives on every page and every width).
import type { ReactNode } from "react";
import Link from "next/link";

import { ThemeSwitch } from "@/components/bencho-pro/theme-switch";
import { CONTENT } from "@/components/shell/content";
import { Brand } from "@/components/site/brand";
import { BRAND } from "@/lib/brand";

const LINKS = [
  ["Everything", "/everything"],
  ["Trends", "/trends"],
  ["My services", "/my-services"],
  ["Teams", "/teams"],
  ["Terminology", "/terminology"],
  ["How we score", "/how-we-score"],
  ["About", "/about"],
  ["Search", "/search"],
] as const;

export function SiteFooter({
  status,
}: {
  /** The ingestion indicator (components/ingestion-status.tsx), streamed on real pages. */
  status?: ReactNode;
}) {
  return (
    <footer className="mt-12 border-t border-rule">
      <div className={`${CONTENT} flex flex-col gap-8 pt-10 pb-12 md:flex-row md:items-start md:justify-between`}>
        <div className="flex flex-col gap-1.5">
          <Brand />
          <p className="text-[0.8125rem] leading-[1.125rem] text-ink-3">{BRAND.tagline}.</p>
          {status && (
            <div className="mt-2" data-slot="sources-status">
              {status}
            </div>
          )}
        </div>
        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 gap-x-10 gap-y-2 pointer-coarse:gap-y-0 text-[0.875rem] leading-5 text-ink-2 sm:grid-cols-4">
            {LINKS.map(([label, href]) => (
              <li key={href}>
                <Link href={href} className="underline-offset-4 hover:text-ink hover:underline pointer-coarse:inline-block pointer-coarse:py-3">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <ThemeSwitch />
      </div>
    </footer>
  );
}
