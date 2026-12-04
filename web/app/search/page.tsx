// Search results (#10): the header's search and the phone tab bar's Search (#16) land here: the
// search form, a count, then the results as compact rows (baseline audit, 2026-12-02: one full
// card per screen, no count, filters in an admin console's words, a bleak "No events match").
// Everything from the API is rendered as text.
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, ViewTransition } from "react";

import { FeedRowsSkeleton } from "@/components/bencho-pro/home-skeleton";
import Link from "next/link";

import { FeedList } from "@/components/feed/feed-list";
import { choice, command } from "@/components/log/controls";
import { SearchResults } from "@/components/site/search-results";
import { IngestionIndicator } from "@/components/ingestion-status";
import { SearchForm } from "@/components/site/search-form";
import { AppShell } from "@/components/shell/app-shell";
import {
  getFilters,
  RefusedSearch,
  SEARCH_KEYS,
  searchEvents,
  type EventPage,
  type SearchFilters,
  type SearchQuery,
} from "@/lib/api";
import { toFeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";
import { THEMES } from "@/lib/nav";
import { WITHIN } from "@/lib/search";

export const metadata: Metadata = { title: "Search · Compromised" };

const COUNT = "mt-8 border-b border-rule pb-3 text-[0.9375rem] leading-[1.375rem] text-ink-2";

type Params = Awaited<PageProps<"/search">["searchParams"]>;

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <AppShell
      current="search"
      status={
        <Suspense fallback={null}>
          <IngestionIndicator />
        </Suspense>
      }
    >
      {/* Below 1024px the page keeps room for the tab bar, so it never covers a result. */}
      <div>
        <h1 className="sr-only">Search</h1>
        <Suspense fallback={<FormSkeleton />}>
          <Form searchParams={searchParams} />
        </Suspense>
        <section aria-label="Search results">
          <Suspense
            fallback={
              <ViewTransition exit="auto" default="none">
                <div aria-busy="true" aria-label="Loading results">
                  <div className={COUNT}>&nbsp;</div>
                  <FeedRowsSkeleton />
                </div>
              </ViewTransition>
            }
          >
            <ViewTransition enter="auto" default="none">
              <Results searchParams={searchParams} />
            </ViewTransition>
          </Suspense>
        </section>
      </div>
    </AppShell>
  );
}

/** The preset range in the address ("within=30"), when it is one the form offers. */
function withinFrom(params: Params): string | undefined {
  const value = params.within;
  return typeof value === "string" && WITHIN.some((w) => w.id === value) ? value : undefined;
}

/** The query and filters as the URL gives them: single strings only, empty ones dropped. A preset
 * range becomes the date it starts from, as the API takes it. */
function queryFrom(params: Params): SearchQuery {
  const query: SearchQuery = {};
  for (const key of [...SEARCH_KEYS, "cursor"] as const) {
    const value = params[key];
    if (typeof value === "string" && value.trim()) query[key] = value.trim();
  }
  const within = withinFrom(params);
  if (within) {
    query.from = new Date(Date.now() - Number(within) * 86_400_000).toISOString().slice(0, 10);
    delete query.to;
  }
  return query;
}

function href(query: SearchQuery & { within?: string; view?: string }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  return params.size ? `/search?${params}` : "/search";
}

async function Form({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  // read per request: a preset range is counted back from today
  await connection();
  const params = await searchParams;
  const within = withinFrom(params);
  const query = queryFrom(params);
  let filters: SearchFilters | null = null;
  try {
    filters = await getFilters();
  } catch {
    // The query alone still works without the filter lists.
  }
  const filtered = within !== undefined || SEARCH_KEYS.some((k) => k !== "q" && query[k]);
  return (
    <SearchForm
      // A new search remounts the form, so its fields show what the URL now says.
      key={`${href({ ...query, cursor: undefined })}|${within ?? ""}`}
      query={within ? { ...query, from: undefined } : query}
      within={within}
      filters={filters}
      clearHref={filtered ? href({ q: query.q }) : undefined}
    />
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  // read per request: a preset range is counted back from today
  await connection();
  const params = await searchParams;
  const within = withinFrom(params);
  const query = queryFrom(params);
  const filtered = within !== undefined || SEARCH_KEYS.some((k) => k !== "q" && query[k]);
  // the address of the next page keeps the preset rather than a fixed date
  // Rows by default; "Full posts" shows each result as the feed's whole post, with its reports
  // and technical details, for a reader checking sources.
  const full = params.view === "full";
  const here = { ...query, from: within ? undefined : query.from, within, view: full ? "full" : undefined };
  const next = (cursor: string) => href({ ...here, cursor });
  let page: EventPage;
  try {
    page = await searchEvents(query);
  } catch (error) {
    return (
      <p className="py-12 text-[0.9375rem] text-ink-2">
        {error instanceof RefusedSearch
          ? "Those filters could not be applied. Clear them and try again."
          : "Search is unavailable right now. Please try again in a minute."}
      </p>
    );
  }
  const items = page.events.map(toFeedItem).map(withLogo);
  if (items.length === 0) return <NoResults q={query.q} clear={filtered ? href({ q: query.q }) : undefined} />;
  const n = items.length;
  const what = query.q ? ` for “${query.q}”` : "";
  return (
    <div>
      <p className={COUNT} data-slot="result-count" aria-live="polite">
        {page.next_cursor
          ? `The newest ${n} results${what}${query.cursor ? ", continued" : ""}. More below.`
          : `${n} ${n === 1 ? "result" : "results"}${what}${query.cursor ? ", continued" : ""}.`}
      </p>
      <nav aria-label="Show results as" className="mt-3 flex gap-x-5 text-[0.9375rem] leading-5">
        {[
          { on: !full, label: "Rows", to: href({ ...here, cursor: query.cursor, view: undefined }) },
          { on: full, label: "Full posts", to: href({ ...here, cursor: query.cursor, view: "full" }) },
        ].map((o) => (
          <Link key={o.label} href={o.to} replace scroll={false} aria-current={o.on ? "page" : undefined} className={choice(o.on)}>
            {o.label}
          </Link>
        ))}
      </nav>
      {full ? <FeedList items={items} /> : <SearchResults items={items} />}
      {page.next_cursor && (
        <div className="mt-6 border-t border-rule pt-6">
          <Link href={next(page.next_cursor)} className={command}>
            More results
          </Link>
        </div>
      )}
    </div>
  );
}

/** Nothing matched: what to try, and places to go on from (baseline audit, #9). */
function NoResults({ q, clear }: { q?: string; clear?: string }) {
  return (
    <section aria-labelledby="no-results" className="mt-8 max-w-[760px] border-t border-rule pt-8" data-slot="no-results">
      <h2 id="no-results" className="text-[1.375rem] leading-7 font-semibold tracking-[-0.015em] text-ink">
        {q ? `Nothing matches “${q}”` : "Nothing matches these filters"}
      </h2>
      <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-[1rem] leading-6 text-ink-2 marker:text-ink-3">
        <li>Check the spelling, or search for the company or app on its own.</li>
        {clear && <li>Fewer filters find more.</li>}
        <li>A company with no incident in our log has no reports here. That does not mean nothing happened.</li>
      </ul>
      <div className="mt-5 flex flex-wrap gap-2">
        {clear && (
          <Link href={clear} className={command}>
            Clear filters
          </Link>
        )}
        <Link href="/everything" className={command}>
          See every incident
        </Link>
      </div>
      <h3 className="mt-8 text-[0.9375rem] leading-[1.375rem] font-semibold text-ink">Or look through a theme</h3>
      <ul aria-label="Themes" className="mt-3 flex flex-wrap gap-2">
        {THEMES.filter((t) => t.tab).map((t) => (
          <li key={t.id}>
            <Link href={`/t/${t.id}`} className={command}>
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The form's height while it streams in (field, then the Filters button on a phone or the filters). */
function FormSkeleton() {
  return (
    <div aria-hidden>
      <div className="h-11" />
      <div className="mt-3 h-11 lg:mt-4 lg:h-[110px]" />
    </div>
  );
}
