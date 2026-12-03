"use client";

// The search page's form: the query, then filters in the site's own words (baseline audit,
// 2026-12-02, #7, #8, #31): the six themes the menu shows, how sure the reports are in the cards'
// own trust words, and when, as preset ranges instead of the browser's mm/dd/yyyy fields. The
// publisher and the finer kind of incident sit under "More filters". On a phone the filters fold
// behind one "Filters" button so the first results show in the first screen.
//
// A GET form, so the URL is the search and it works before hydration; once hydrated it navigates
// on the client and leaves empty fields out of the URL. Choosing a filter applies it at once.
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { command, field, primary } from "@/components/log/controls";
import type { FilterOption, SearchFilters, SearchQuery } from "@/lib/api";
import { THEMES } from "@/lib/nav";
import { WITHIN } from "@/lib/search";
import { formatDay } from "@/lib/time";
import { cn } from "@/lib/utils";

const LABEL = "text-[0.8125rem] leading-[1.125rem] font-medium text-ink-2";
const SELECT =
  "h-11 w-full min-w-0 appearance-none rounded-[10px] border border-rule bg-raised pr-9 pl-3 text-[0.9375rem] text-ink transition-colors duration-(--motion-fast) hover:border-ink-3 focus-visible:border-ink";

/** How sure the reports are, as the cards say it. */
const SURE_WORDS: Record<string, string> = {
  confirmed: "Confirmed by the company",
  reported: "Reported by news outlets",
  investigating: "Under investigation",
  claimed: "Claimed by attackers, not confirmed",
  disputed: "Disputed",
};


/** Themes the search can filter by: those with a list of their own in the API. */
const THEME_OPTIONS = THEMES.filter((t) => t.tab).map((t) => ({ id: t.tab!, label: t.label }));

export function SearchForm({
  query,
  within,
  filters,
  clearHref,
}: {
  query: SearchQuery;
  /** The preset range chosen ("7", "30", "90"), when one is. */
  within?: string;
  /** Null when the filter values could not be loaded: the query alone still works. */
  filters: SearchFilters | null;
  /** The same query without filters, shown only when a filter is set. */
  clearHref?: string;
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const apply = () => form.current?.requestSubmit();
  const custom = !within && Boolean(query.from || query.to);
  const set = [query.tab, query.status, within || custom, query.source, query.category].filter(Boolean).length;
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(Boolean(query.source || query.category));

  return (
    <form
      ref={form}
      action="/search"
      role="search"
      aria-label="Search incidents"
      onSubmit={(e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        const data = new FormData(e.currentTarget);
        // a preset range replaces dates that came in the address
        const preset = String(data.get("within") ?? "");
        for (const [key, value] of data) {
          const text = typeof value === "string" ? value.trim() : "";
          if (!text || (preset && (key === "from" || key === "to"))) continue;
          if (key === "within" && text === "custom") continue;
          params.set(key, text);
        }
        router.push(params.size ? `/search?${params}` : "/search");
      }}
    >
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-ink-3"
            strokeWidth={1.75}
          />
          <input
            name="q"
            type="search"
            defaultValue={query.q ?? ""}
            maxLength={200}
            placeholder="A company, an app, a product or a CVE number"
            aria-label="Search incidents"
            className={`${field} pl-10`}
          />
        </div>
        <button type="submit" className={primary}>
          Search
        </button>
      </div>

      {filters && (
        <>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="search-filters"
            className={cn(command, "mt-3 h-11 lg:hidden")}
            data-slot="filters-toggle"
          >
            <SlidersHorizontal aria-hidden className="size-4" strokeWidth={1.75} />
            {set ? `Filters · ${set} on` : "Filters"}
          </button>
          <div
            id="search-filters"
            className={cn("mt-4 flex-col gap-4 lg:flex", open ? "flex" : "hidden")}
            data-slot="filters"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:max-w-[880px]">
              <Choice name="tab" label="Theme" any="Every theme" options={THEME_OPTIONS} value={query.tab} onChange={apply} />
              <Choice
                name="status"
                label="How sure"
                any="Any"
                options={filters.statuses.map((s) => ({ id: s.id, label: SURE_WORDS[s.id] ?? s.label }))}
                value={query.status}
                onChange={apply}
              />
              <Choice
                name="within"
                label="When"
                any="Any time"
                options={[
                  ...WITHIN,
                  ...(custom ? [{ id: "custom", label: customLabel(query.from, query.to) }] : []),
                ]}
                value={within ?? (custom ? "custom" : undefined)}
                onChange={apply}
              />
            </div>
            {/* dates that came in the address, kept until a preset replaces them */}
            {custom && query.from && <input type="hidden" name="from" value={query.from} />}
            {custom && query.to && <input type="hidden" name="to" value={query.to} />}
            {more ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:max-w-[880px]" data-slot="more-filters">
                <Choice name="source" label="Reported by" any="Any source" options={filters.sources} value={query.source} onChange={apply} />
                <Choice name="category" label="Kind of incident" any="Any kind" options={filters.categories} value={query.category} onChange={apply} />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setMore(true)}
                className="self-start text-[0.875rem] leading-5 font-medium text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink"
              >
                More filters: who reported it, the kind of incident
              </button>
            )}
          </div>
        </>
      )}
      {clearHref && (
        <Link href={clearHref} className={cn(command, "mt-3 max-lg:h-11")} data-slot="clear-filters">
          <X aria-hidden className="size-3.5" strokeWidth={2} />
          Clear filters
        </Link>
      )}
    </form>
  );
}

function customLabel(from?: string, to?: string) {
  const day = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? formatDay(`${d}T12:00:00Z`, "UTC") : null);
  const a = day(from);
  const b = day(to);
  return a && b ? `${a} to ${b}` : a ? `From ${a}` : b ? `Until ${b}` : "Chosen dates";
}

function Choice({
  name,
  label,
  any,
  options,
  value,
  onChange,
}: {
  name: string;
  label: string;
  any: string;
  options: readonly FilterOption[] | readonly { id: string; label: string }[];
  value?: string;
  onChange: () => void;
}) {
  const id = `filter-${name}`;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <div className="relative">
        <select id={id} name={name} defaultValue={value ?? ""} onChange={onChange} className={SELECT}>
          <option value="">{any}</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        {/* the arrow in the page's own ink, in place of the browser's */}
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-ink-3" strokeWidth={2} />
      </div>
    </div>
  );
}
