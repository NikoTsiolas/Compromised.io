"use client";

// The lookup page's working part (#12). The reader types names (chips, with catalog suggestions
// filtered in this browser), presses Check, and sees one group per name: the feed's rows for each
// public report from the last 90 days, or a plain "No public reports" that never reads as "you
// are safe". The fixed disclaimer sits above the results and stays in view while they scroll.
// The reader's list is the one watchlist (lib/watchlist.ts) the Feed's Watch button also fills;
// "Check all" looks up everything on it in one press. Names live only in this browser and leave
// it only in the lookup request's body: never in the URL, and the answer is never cached.
import { Eye, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { FeedRowsSkeleton } from "@/components/bencho-pro/home-skeleton";
import { NameChips } from "@/components/bencho-pro/name-chips";
import { FeedList } from "@/components/feed/feed-list";
import type { FeedItem } from "@/lib/feed";
import { WatchButton } from "@/components/feed/post-actions";
import { Button } from "@/components/ui/button";
import {
  MAX_NAME_LENGTH,
  MAX_NAMES,
  type LookupGroup,
  type LookupResult,
  type Suggestion,
} from "@/lib/lookup";
import { unwatch, useWatchlist, useWatchlistKept } from "@/lib/watchlist";

type State =
  | { kind: "idle" }
  | { kind: "loading"; count: number }
  | { kind: "done"; result: LookupResult }
  | { kind: "failed"; message: string };

const LABEL =
  "text-[0.8125rem] leading-4 font-medium text-ink-3";

export function LookupView() {
  const fieldId = useId();
  const hintId = useId();
  const [names, setNames] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [state, setState] = useState<State>({ kind: "idle" });
  const results = useRef<HTMLHeadingElement>(null);
  const list = useWatchlist();

  // The whole catalog, once. Filtering happens here, so what the reader types is never sent.
  useEffect(() => {
    let live = true;
    fetch("/api/lookup/names")
      .then((r) => (r.ok ? r.json() : []))
      .then((s: Suggestion[]) => live && setSuggestions(s))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  async function check(toCheck: string[]) {
    if (toCheck.length === 0) return;
    setState({ kind: "loading", count: toCheck.length });
    try {
      const response = await fetch("/api/lookup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ names: toCheck }),
        cache: "no-store",
      });
      if (!response.ok) {
        setState({
          kind: "failed",
          message:
            response.status === 422
              ? `Check up to ${MAX_NAMES} names at a time, each under ${MAX_NAME_LENGTH} characters.`
              : "The lookup is unavailable right now. Please try again in a minute.",
        });
        return;
      }
      setState({ kind: "done", result: await response.json() });
    } catch {
      setState({ kind: "failed", message: "The lookup could not be reached. Check your connection and try again." });
    }
    requestAnimationFrame(() => results.current?.focus());
  }

  const count = names.length;
  return (
    // Phones: field, the reader's list, then results. Desktop: the list beside both.
    <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_280px] lg:grid-rows-[auto_1fr]">
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            check(names);
          }}
        >
          <label htmlFor={fieldId} className={LABEL}>
            Companies or products
          </label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <NameChips
                id={fieldId}
                names={names}
                onNamesChange={setNames}
                suggestions={suggestions}
                max={MAX_NAMES}
                maxLength={MAX_NAME_LENGTH}
                describedBy={hintId}
              />
            </div>
            <Button
              type="submit"
              disabled={count === 0 || state.kind === "loading"}
              className="h-11 rounded-[6px] px-5 text-[0.9375rem] font-semibold"
            >
              {count === 0 ? "Check" : `Check ${count} ${count === 1 ? "name" : "names"}`}
            </Button>
          </div>
          <p id={hintId} className="mt-2 text-[0.8125rem] leading-[1.125rem] text-ink-3">
            Press Enter after each name. No account needed, and we never ask who you are.
          </p>
        </form>
      </div>

      <aside
        aria-label="Your list"
        className="lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start"
      >
        <WatchlistPanel list={list} onCheck={() => check(list)} busy={state.kind === "loading"} />
      </aside>

      <div className="min-w-0 lg:col-start-1 lg:row-start-2">
        <section aria-labelledby={`${fieldId}-results`}>
          <h2
            id={`${fieldId}-results`}
            ref={results}
            tabIndex={-1}
            className={`${LABEL} border-b border-rule-strong pb-2 outline-none`}
          >
            Results
          </h2>
          <Disclaimer />
          <Results state={state} />
        </section>
      </div>
    </div>
  );
}

/** The fixed disclaimer: always on the page, and pinned above the results as they scroll. */
function Disclaimer() {
  return (
    <div
      role="note"
      aria-label="What this page can tell you"
      className="sticky top-0 z-10 -mx-1 border-b border-rule bg-background px-1 py-3 text-[0.875rem] leading-5 text-ink-2"
    >
      This page shows public reports only. It cannot tell whether you or your accounts were
      affected.
    </div>
  );
}

function Results({ state }: { state: State }) {
  if (state.kind === "idle") {
    return (
      <p className="py-8 text-[0.9375rem] leading-[1.375rem] text-ink-3">
        Add the companies, apps and products you use, then press Check.
      </p>
    );
  }
  if (state.kind === "loading") {
    return (
      <div aria-busy="true" aria-label="Checking">
        <FeedRowsSkeleton />
      </div>
    );
  }
  if (state.kind === "failed") {
    return <p className="py-8 text-[0.9375rem] leading-[1.375rem] text-ink-2">{state.message}</p>;
  }
  // An event two names share (Windows is Microsoft's) is drawn once, under the first name;
  // later groups point back to it, so no event's picture or headline id appears twice.
  const firstUnder = new Map<string, string>();
  const groups = state.result.groups.map((group) => {
    const items = [];
    const repeats = [];
    for (const item of group.items) {
      const under = firstUnder.get(item.id);
      if (under === undefined) {
        firstUnder.set(item.id, group.name);
        items.push(item);
      } else {
        repeats.push({ item, under });
      }
    }
    return { group, items, repeats };
  });
  return (
    <div className="flex flex-col">
      {groups.map(({ group, items, repeats }) => (
        <Group
          key={group.name}
          group={group}
          items={items}
          repeats={repeats}
          days={state.result.windowDays}
        />
      ))}
    </div>
  );
}

function Group({
  group,
  items,
  repeats,
  days,
}: {
  group: LookupGroup;
  items: FeedItem[];
  repeats: { item: FeedItem; under: string }[];
  days: number;
}) {
  const headingId = useId();
  const n = group.items.length;
  const company = group.matched ?? group.name;
  const renamed = group.matched && group.matched.toLocaleLowerCase() !== group.name.toLocaleLowerCase();
  return (
    <section
      aria-label={`Results for ${group.name}`}
      aria-describedby={headingId}
      className="border-b border-rule py-6 last:border-b-0"
    >
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-[1.25rem] leading-7 font-semibold tracking-[-0.015em] break-words text-ink">
            {group.name}
          </h3>
          <p id={headingId} className="mt-0.5 text-[0.875rem] leading-5 text-ink-2">
            {n === 0
              ? `No public reports in the last ${days} days`
              : `${n} public ${n === 1 ? "report" : "reports"} in the last ${days} days`}
            {renamed && <span className="text-ink-3"> · Matched as {group.matched}</span>}
          </p>
        </div>
        <WatchButton company={company} variant="pill" className="mt-1.5" />
      </header>
      {n === 0 ? (
        <p className="mt-3 max-w-[60ch] text-[0.9375rem] leading-[1.375rem] text-ink-3">
          {group.matched
            ? `None of the sources we follow reported an incident about ${group.matched} in that time. That does not mean ${group.matched} is safe, or that your account is unaffected.`
            : "We do not recognise this name, and none of the sources we follow named it in that time. Check the spelling, or try the name the company itself uses. That does not mean it is safe."}
        </p>
      ) : (
        <div className="mt-2">
          <FeedList items={items} />
          {repeats.length > 0 && (
            <ul className={items.length ? "mt-2 border-t border-rule pt-3" : "mt-2"}>
              {repeats.map(({ item, under }) => (
                <li key={item.id} className="py-1 text-[0.875rem] leading-5 text-ink-3">
                  Shown above under {under}:{" "}
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    referrerPolicy="no-referrer"
                    className="font-medium text-ink underline-offset-4 hover:underline"
                  >
                    {item.headline}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function WatchlistPanel({
  list,
  onCheck,
  busy,
}: {
  list: string[];
  onCheck: () => void;
  busy: boolean;
}) {
  const kept = useWatchlistKept();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="border-t border-rule pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id={titleId} className={LABEL}>
          Your list
        </h2>
        <Link
          href="/services"
          className="text-xs font-medium text-ink-2 underline-offset-4 hover:text-ink hover:underline"
        >
          Change your services
        </Link>
      </div>
      {list.length === 0 ? (
        <p className="mt-2 text-[0.875rem] leading-5 text-ink-2">
          Your list is empty.{" "}
          <span className="text-ink-3">
            Press Watch on a result, or choose your services, to keep a name here. It is the same
            list Home shows first.
          </span>
        </p>
      ) : (
        <>
          <ul aria-label="Watched companies" className="mt-2 flex flex-col">
            {list.map((company) => (
              <li key={company} className="flex items-center gap-2 py-0.5">
                <Eye aria-hidden className="size-4 flex-none text-ink-3" strokeWidth={1.75} />
                <span className="min-w-0 flex-1 truncate text-[0.9375rem] leading-5 font-medium text-ink">
                  {company}
                </span>
                <button
                  type="button"
                  onClick={() => unwatch(company)}
                  aria-label={`Stop watching ${company}`}
                  className="grid size-9 flex-none cursor-pointer place-items-center rounded-full text-ink-3 hover:bg-raised hover:text-ink"
                >
                  <X aria-hidden className="size-4" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="outline"
            onClick={onCheck}
            disabled={busy || list.length > MAX_NAMES}
            className="mt-3 h-11 w-full rounded-[6px] border-ink bg-raised text-[0.9375rem] font-semibold"
          >
            {`Check all ${list.length}`}
          </Button>
          {list.length > MAX_NAMES && (
            <p className="mt-2 text-[0.8125rem] text-ink-3">
              Up to {MAX_NAMES} names can be checked at once.
            </p>
          )}
        </>
      )}
      <p className="mt-3 text-xs leading-4 text-ink-3">
        {kept
          ? "Kept in this browser only. It is the same list as Watching in the Feed."
          : "This browser is not letting us keep a list, so it will be gone when you leave or reload the page."}
      </p>
    </section>
  );
}
