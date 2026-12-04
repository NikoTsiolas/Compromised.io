"use client";
// The one service picker (since 2026-12-03), as Home's side sheet draws it: a search field on a
// hairline, the companies as round marks with their names, a ring and a tick on the chosen ones,
// and "Add" for a name the catalog does not know. Used by Home's sheet (instruments.tsx) and by
// the picker's own page (picker.tsx); each keeps its own list (account or this browser) and says
// what a tap does through `onToggle` and `onAdd`.
import { Check, Plus, Search, X } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import { CompanyAvatar } from "@/components/feed/company-avatar";
import type { PickerName } from "@/components/services/picker";
import { cn } from "@/lib/utils";

const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function PickGrid({
  names,
  has,
  onToggle,
  onAdd,
  label,
  placeholder = "Search, or type a name",
  limit,
  onlyMarked = false,
  mark,
  columns = "grid-cols-4 sm:grid-cols-6 lg:grid-cols-8",
  heading = false,
}: {
  names: PickerName[];
  has: (name: string) => boolean;
  onToggle: (entry: { name: string; key?: string }) => void;
  onAdd: (name: string) => void;
  /** The search field's accessible name. */
  label: string;
  placeholder?: string;
  /** How many to show before "Show all" (and before a search). */
  limit: number;
  /** Before a search, only names with a real mark (Home's sheet). */
  onlyMarked?: boolean;
  /** Something drawn on a chosen mark (Home's verdict mark); a tick otherwise. */
  mark?: (name: string) => ReactNode;
  columns?: string;
  /** A small heading over the list: the count of matches, or what comes first. */
  heading?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const q = query.trim();

  const matches = useMemo(() => {
    if (!q) return onlyMarked ? names.filter((n) => n.logo) : names;
    const lower = q.toLowerCase();
    return names.filter((n) => n.name.toLowerCase().includes(lower) || n.aliases.some((a) => a.toLowerCase().includes(lower)));
  }, [names, q, onlyMarked]);
  const shown = q || all ? matches.slice(0, q ? 200 : undefined) : matches.slice(0, limit);
  // A name already in the list under another spelling ("Chase" finds JPMorgan Chase) offers no Add.
  const whole = q ? new RegExp(`(^|\\W)${escape(q)}($|\\W)`, "i") : null;
  const known =
    names.some((n) => same(n.name, q) || n.aliases.some((a) => same(a, q))) ||
    (whole !== null && matches.some((n) => whole.test(n.name) || n.aliases.some((a) => a.toLowerCase().includes(q.toLowerCase()))));
  /** The other name a search found an entry by ("Microsoft 365" finds Microsoft Office). */
  const viaAlias = (n: PickerName) =>
    q && !n.name.toLowerCase().includes(q.toLowerCase()) ? n.aliases.find((a) => a.toLowerCase().includes(q.toLowerCase())) : undefined;
  const add = () => {
    if (!q) return;
    onAdd(q);
    setQuery("");
  };

  return (
    <div className="flex min-w-0 flex-col" data-slot="pick-grid">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (q && !known) add();
        }}
      >
        <label className="flex h-11 items-center gap-2.5 border-b border-rule bg-transparent focus-within:border-ink">
          <Search aria-hidden className="size-[18px] flex-none text-ink-2" strokeWidth={1.75} />
          <span className="sr-only">{label}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            maxLength={100}
            className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-2"
          />
          {q && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear the search" className="grid size-8 place-items-center rounded-full text-ink-2 hover:text-ink" data-slot="clear-search">
              <X aria-hidden className="size-4" />
            </button>
          )}
        </label>
      </form>
      {heading && (
        <h2 className="mt-6 text-[0.9375rem] leading-[1.375rem] font-semibold text-ink">
          {q ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}` : "Everyday apps, shops and services first"}
        </h2>
      )}
      <ul className={cn("mt-4 grid gap-x-2 gap-y-4", columns)} aria-label="Companies and apps">
        {shown.map((n) => {
          const on = has(n.name);
          const alias = viaAlias(n);
          return (
            <li key={n.key || `name:${n.name}`}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onToggle({ name: n.name, key: n.catalogKey ?? undefined })}
                className="group flex w-full min-w-0 flex-col items-center gap-2 rounded-[10px] py-1 active:scale-[0.95]"
                data-slot="pick"
              >
                <span className={cn("relative transition-[translate] duration-300 ease-(--ease-out) group-hover:-translate-y-1", !n.logo && "w-full")}>
                  {/* a real mark, or the name itself in its place: never an invented letter or an
                      empty disc */}
                  {n.logo ? (
                    <CompanyAvatar noLetter organization={n.name} logo={n.logo} size="lg" />
                  ) : (
                    <span className="line-clamp-3 grid h-14 w-full place-items-center px-1 text-center text-[13px] leading-4 font-semibold text-ink" data-avatar="name">
                      {n.name}
                    </span>
                  )}
                  {on && <span aria-hidden className={cn("pick-ring absolute -inset-[5px] border-2 border-ink", n.logo ? "rounded-full" : "rounded-[10px]")} />}
                  {on &&
                    (mark?.(n.name) ?? (
                      <span aria-hidden className="absolute -top-1 -right-1 grid size-[18px] place-items-center rounded-full bg-ink text-background ring-2 ring-background">
                        <Check className="size-[11px]" strokeWidth={3} />
                      </span>
                    ))}
                </span>
                {n.logo && <span className={cn("line-clamp-2 w-full text-center text-[12px] leading-4", on ? "text-ink underline" : "text-ink-2")}>{n.name}</span>}
                {alias && (
                  <span className="line-clamp-1 w-full text-center text-[11px] leading-4 text-ink-3" data-slot="alias">
                    Includes {alias}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {q && !known && (
        <button type="button" onClick={add} className="mt-3 inline-flex items-center gap-1.5 self-start text-[13px] leading-5 font-medium text-ink underline decoration-rule underline-offset-4 hover:decoration-ink" data-slot="add-typed">
          <Plus aria-hidden className="size-3.5" />
          Add &ldquo;{q}&rdquo;
        </button>
      )}
      {!q && !all && matches.length > limit && (
        <button type="button" onClick={() => setAll(true)} className="mt-5 self-start text-[13px] leading-5 text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
          Show all {matches.length}
        </button>
      )}
    </div>
  );
}
