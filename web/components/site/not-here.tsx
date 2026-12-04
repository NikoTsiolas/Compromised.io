// What a reader sees at an address that leads nowhere (three audits of 2026-12-02: the framework's
// bare white 404 had no menu, no way back, and stayed white in the dark theme). One plain sentence,
// search, the themes and Home, inside the site's shell.
import { Search } from "lucide-react";
import Link from "next/link";

import { command, field, primary } from "@/components/log/controls";
import { THEMES } from "@/lib/nav";

export function NotHere({ title, line }: { title: string; line: string }) {
  return (
    <section aria-labelledby="not-here-title" className="max-w-[760px] py-4" data-slot="not-found">
      <h1 id="not-here-title" className="text-[1.875rem] leading-9 font-semibold tracking-[-0.02em] text-ink sm:text-[2.375rem] sm:leading-[2.75rem]">
        {title}
      </h1>
      <p className="mt-3 text-[1.0625rem] leading-[1.625rem] text-ink-2">{line}</p>
      <form role="search" action="/search" className="mt-6 flex gap-2">
        <label htmlFor="not-here-q" className="sr-only">
          Search incidents
        </label>
        <input id="not-here-q" name="q" type="search" placeholder="Search a company, product or CVE" className={`${field} max-w-[420px]`} />
        <button type="submit" className={command}>
          <Search aria-hidden className="size-4" />
          Search
        </button>
      </form>
      <ul aria-label="Themes" className="mt-6 flex flex-wrap gap-2">
        {THEMES.map((t) => (
          <li key={t.id}>
            <Link href={`/t/${t.id}`} className={command}>
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/" className={`${primary} mt-8`}>
        Go to Home
      </Link>
    </section>
  );
}
