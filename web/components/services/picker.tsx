"use client";
// "What do you use?" (v1 layouts, #29, mock C): tap the shops, banks, apps and services you use,
// search the catalog or add a name it does not know, and see the list you are building beside it.
// Signed in, each tap is kept on the account at once (/api/services); signed out, in this browser
// (lib/watchlist.ts), the same list the incident pages' Watch button keeps. Nothing here says a
// reader was affected by anything.
import { Check, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { primary } from "@/components/log/controls";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import type { Service } from "@/lib/account";
import type { Logo } from "@/lib/feed";
import { cn } from "@/lib/utils";
import { isWatched, toggleWatch, unwatch, useWatchlist, watch } from "@/lib/watchlist";

export type PickerName = {
  /** Unique on the page; the catalog's key, or one made from the name. */
  key: string;
  /** The catalog's key, null for an organisation the catalog does not know (added by name). */
  catalogKey: string | null;
  name: string;
  aliases: string[];
  logo: Logo | null;
};

const SHOWN = 48;
const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function Picker({ names, signedIn }: { names: PickerName[]; signedIn: { csrf: string; services: Service[] } | null }) {
  const kept = useWatchlist();
  const [services, setServices] = useState<Service[]>(signedIn?.services ?? []);
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chosen = signedIn ? services.map((s) => s.name) : kept;
  const has = (name: string) => (signedIn ? services.some((s) => same(s.name, name)) : isWatched(kept, name));

  const q = query.trim();
  const matches = useMemo(() => {
    if (!q) return names;
    const lower = q.toLowerCase();
    return names.filter((n) => n.name.toLowerCase().includes(lower) || n.aliases.some((a) => a.toLowerCase().includes(lower)));
  }, [names, q]);
  const shown = q || all ? matches : matches.slice(0, SHOWN);
  const exact = names.some((n) => same(n.name, q) || n.aliases.some((a) => same(a, q)));
  // The name is already in the list under another spelling (round 1 desktop audit: "Chase"
  // offered JPMorgan Chase and 'Add "Chase"' side by side), so there is nothing to add.
  const whole = q ? new RegExp(`(^|\\W)${escape(q)}($|\\W)`, "i") : null;
  const known =
    exact ||
    (whole !== null &&
      matches.some((n) => whole.test(n.name) || n.aliases.some((a) => a.toLowerCase().includes(q.toLowerCase()))));
  /** The other name a search found an entry by, when its own name does not contain the words
   * ("Microsoft 365" finds Microsoft Office). */
  const viaAlias = (n: PickerName) =>
    q && !n.name.toLowerCase().includes(q.toLowerCase())
      ? n.aliases.find((a) => a.toLowerCase().includes(q.toLowerCase()))
      : undefined;

  const send = async (body: Record<string, string>) => {
    setError(null);
    const response = await fetch("/api/services", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...body, csrf: signedIn!.csrf }),
    }).catch(() => null);
    if (!response?.ok) {
      setError("That did not save. Please try again in a moment.");
      return null;
    }
    // removing answers with the whole list; adding, with the one service added
    const answer = (await response.json()) as { services?: Service[] } & Partial<Service>;
    return { services: answer.services ?? (answer.id ? [answer as Service] : []) };
  };

  const toggle = async (entry: { name: string; key?: string }) => {
    if (!signedIn) return toggleWatch(entry.name);
    const existing = services.find((s) => same(s.name, entry.name));
    const answer = existing ? await send({ action: "remove", id: existing.id }) : await send({ action: "add", ...(entry.key ? { key: entry.key } : { name: entry.name }) });
    if (answer && existing) setServices(answer.services);
    else if (answer) setServices((list) => [...list, ...answer.services.filter((s) => !list.some((l) => l.id === s.id))]);
  };

  const remove = (name: string) => {
    if (!signedIn) return unwatch(name);
    void toggle({ name });
  };

  const addTyped = () => {
    if (!q) return;
    if (signedIn) void toggle({ name: q });
    else watch(q);
    setQuery("");
  };

  return (
    <div className="grid grid-cols-1 gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
      <div className="min-w-0">
        <h1 className="text-[2.125rem] leading-[2.5rem] font-bold tracking-[-0.025em] text-ink sm:text-[2.75rem] sm:leading-[3.125rem]">What do you use?</h1>
        <p className="mt-3 max-w-[62ch] text-[1.0625rem] leading-[1.625rem] text-ink-2">
          Tap the shops, banks, apps and services you use. When one of them has an incident, you will see it first on Home, with a
          plain verdict and the steps to take.
        </p>

        <form
          role="search"
          className="mt-6 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (q && !known) addTyped();
          }}
        >
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-rule bg-raised pr-1.5 pl-4 focus-within:border-ink">
            <Search aria-hidden className="size-[18px] flex-none text-ink-3" strokeWidth={1.75} />
            <span className="sr-only">Search {names.length} companies and apps</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${names.length} companies and apps`}
              maxLength={100}
              className="min-w-0 flex-1 bg-transparent text-[1rem] text-ink outline-none placeholder:text-ink-3"
            />
            {/* its own clear control, with a word, instead of the browser's blue cross */}
            {q && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="inline-flex h-10 flex-none items-center gap-1 rounded-full px-3 text-[0.875rem] font-medium text-ink-2 hover:bg-surface hover:text-ink"
                data-slot="clear-search"
              >
                <X aria-hidden className="size-3.5" strokeWidth={2} />
                Clear
              </button>
            )}
          </label>
        </form>

        <h2 className="mt-8 text-[0.9375rem] leading-[1.375rem] font-bold text-ink">
          {q ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}` : "Everyday apps, shops and services first"}
        </h2>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" aria-label="Companies and apps">
          {shown.map((n) => {
            const on = has(n.name);
            return (
              <li key={n.key || `name:${n.name}`}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle({ name: n.name, key: n.catalogKey ?? undefined })}
                  className={cn(
                    "relative flex h-full min-h-[7.5rem] w-full min-w-0 flex-col items-center justify-center gap-2.5 rounded-[12px] border bg-raised px-3 pt-4 pb-3.5 text-center transition-colors duration-(--motion-fast)",
                    on ? "border-ink" : "border-rule hover:border-ink-3",
                  )}
                  data-slot="pick"
                >
                  {/* a mark only where there is a real one: a wall of letter discs read as
                      placeholders (round 1 audits) */}
                  {n.logo && <CompanyAvatar organization={n.name} logo={n.logo} />}
                  <span className={cn("line-clamp-2 font-medium text-ink", n.logo ? "text-[0.875rem] leading-[1.1875rem]" : "my-auto text-[0.9375rem] leading-5")}>{n.name}</span>
                  {viaAlias(n) && (
                    <span className="text-[0.75rem] leading-4 text-ink-3" data-slot="alias">
                      Includes {viaAlias(n)}
                    </span>
                  )}
                  {on && (
                    <span aria-hidden className="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-ink text-background">
                      <Check className="size-3" strokeWidth={3} />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        {q && !known && (
          <button type="button" onClick={addTyped} className="mt-4 inline-flex items-center gap-2 text-[0.9375rem] leading-6 font-medium text-ink underline decoration-rule underline-offset-4 hover:decoration-ink" data-slot="add-typed">
            <Plus aria-hidden className="size-4" />
            Add &ldquo;{q}&rdquo; to your list
          </button>
        )}
        {!q && !all && matches.length > SHOWN && (
          <button type="button" onClick={() => setAll(true)} className="mt-5 text-[0.9375rem] leading-6 text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
            Show all {matches.length}
          </button>
        )}
        <p className="mt-6 text-[0.875rem] leading-5 text-ink-3">Cannot find one? Type its name above and add it.</p>
        {/* the count and Done stay in reach while the grid scrolls, below the side list's width
            (the phone audit: they appeared only after four screens of names) */}
        <div className="sticky bottom-3 z-40 mt-6 flex items-center justify-between gap-3 rounded-full border border-rule bg-raised py-2 pr-2 pl-5 shadow-[0_6px_24px_-8px_color-mix(in_srgb,var(--c-ink)_30%,transparent)] lg:hidden" data-slot="picker-bar">
          <span className="text-[0.9375rem] leading-5 font-medium text-ink tabular">
            {chosen.length} chosen
          </span>
          <Link href="/" className={cn(primary, "h-10 px-4 text-[0.875rem]")}>
            Done
          </Link>
        </div>
      </div>

      <aside aria-labelledby="chosen-title" className="min-w-0 lg:sticky lg:top-6 lg:self-start lg:border-l lg:border-rule lg:pl-8" data-slot="chosen">
        <div className="flex items-baseline justify-between gap-4 max-lg:border-t max-lg:border-rule max-lg:pt-6">
          <h2 id="chosen-title" className="text-[1.375rem] leading-7 font-bold tracking-[-0.015em] text-ink">
            Your services
          </h2>
          <span className="text-[0.9375rem] leading-6 text-ink-3 tabular" data-slot="chosen-count">
            {chosen.length}
          </span>
        </div>
        <p className="mt-1 text-[0.875rem] leading-5 text-ink-3">{signedIn ? "Kept on your account." : "Kept in this browser, no account needed."}</p>
        {chosen.length ? (
          <ul className="mt-4 flex flex-col" aria-label="Chosen services">
            {chosen.map((name) => (
              <li key={name} className="flex items-center gap-3 border-t border-rule py-2.5 first:border-t-0">
                <CompanyAvatar organization={name} logo={names.find((n) => same(n.name, name))?.logo ?? null} size="sm" />
                <span className="min-w-0 flex-1 truncate text-[0.9375rem] leading-5 text-ink">{name}</span>
                <button type="button" onClick={() => remove(name)} aria-label={`Remove ${name}`} className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-surface hover:text-ink">
                  <X aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-[0.9375rem] leading-[1.375rem] text-ink-2">Nothing chosen yet. Tap a name to add it.</p>
        )}
        <Link href="/" className={cn(primary, "mt-6 w-full")} data-slot="done">
          Done, show my Home
        </Link>
        <p role="status" className="mt-2 min-h-5 text-[0.8125rem] leading-5 text-red-ink empty:min-h-0">
          {error ?? ""}
        </p>
        <section aria-labelledby="picker-next" className="mt-8 border-t border-rule pt-6 max-lg:hidden" data-slot="what-next">
          <h3 id="picker-next" className="text-[0.9375rem] leading-[1.375rem] font-bold text-ink">
            What happens next
          </h3>
          <ol className="mt-3 flex flex-col gap-3 text-[0.875rem] leading-5 text-ink-2">
            {[
              "Home shows these first, each with the most pressing verdict in our log, or that we have no reports.",
              "When one of them has an incident, Home leads with it and its first step.",
              signedIn
                ? "The list is kept on your account and nowhere else."
                : "The list stays in this browser. Nobody else sees it.",
            ].map((line, i) => (
              <li key={i} className="flex gap-3">
                <span aria-hidden className="w-4 flex-none text-ink-3 tabular">
                  {i + 1}
                </span>
                {line}
              </li>
            ))}
          </ol>
        </section>
        {!signedIn && (
          <p className="mt-4 text-[0.875rem] leading-[1.3125rem] text-ink-3">
            To keep them on every device,{" "}
            <Link href="/sign-in" className="text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
              sign in
            </Link>{" "}
            with an emailed link. No password.
          </p>
        )}
      </aside>
    </div>
  );
}
