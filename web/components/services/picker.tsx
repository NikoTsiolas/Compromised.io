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

export type PickerName = { key: string; name: string; aliases: string[]; logo: Logo | null; often: boolean };

const SHOWN = 48;
const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;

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
        <h1 className="text-[34px] leading-[40px] font-bold tracking-[-0.025em] text-ink sm:text-[44px] sm:leading-[50px]">What do you use?</h1>
        <p className="mt-3 max-w-[62ch] text-[17px] leading-[26px] text-ink-2">
          Tap the shops, banks, apps and services you use. When one of them has an incident, you will see it first on Home, with a
          plain verdict and the steps to take.
        </p>

        <form
          role="search"
          className="mt-6 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (q && !exact) addTyped();
          }}
        >
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-rule bg-raised px-4 focus-within:border-ink">
            <Search aria-hidden className="size-[18px] flex-none text-ink-3" strokeWidth={1.75} />
            <span className="sr-only">Search {names.length} companies and apps</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${names.length} companies and apps`}
              maxLength={100}
              className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-3"
            />
          </label>
        </form>

        <h2 className="mt-8 text-[15px] leading-[22px] font-bold text-ink">
          {q ? `${matches.length} ${matches.length === 1 ? "match" : "matches"}` : "Most often in our log, then A to Z"}
        </h2>
        <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" aria-label="Companies and apps">
          {shown.map((n) => {
            const on = has(n.name);
            return (
              <li key={n.key}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle({ name: n.name, key: n.key })}
                  className={cn(
                    "relative flex h-full w-full min-w-0 flex-col items-center gap-2.5 rounded-[12px] border bg-raised px-3 pt-4 pb-3.5 text-center transition-colors duration-(--motion-fast)",
                    on ? "border-ink" : "border-rule hover:border-ink-3",
                  )}
                  data-slot="pick"
                >
                  <CompanyAvatar organization={n.name} logo={n.logo} />
                  <span className="line-clamp-2 text-[14px] leading-[19px] font-medium text-ink">{n.name}</span>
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
        {q && !exact && (
          <button type="button" onClick={addTyped} className="mt-4 inline-flex items-center gap-2 text-[15px] leading-6 font-medium text-ink underline decoration-rule underline-offset-4 hover:decoration-ink" data-slot="add-typed">
            <Plus aria-hidden className="size-4" />
            Add &ldquo;{q}&rdquo; to your list
          </button>
        )}
        {!q && !all && matches.length > SHOWN && (
          <button type="button" onClick={() => setAll(true)} className="mt-5 text-[15px] leading-6 text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
            Show all {matches.length}
          </button>
        )}
        <p className="mt-6 text-[14px] leading-5 text-ink-3">Cannot find one? Type its name above and add it.</p>
        {/* the count and Done stay in reach while the grid scrolls, below the side list's width
            (the phone audit: they appeared only after four screens of names) */}
        <div className="sticky bottom-3 z-40 mt-6 flex items-center justify-between gap-3 rounded-full border border-rule bg-raised py-2 pr-2 pl-5 shadow-[0_6px_24px_-8px_color-mix(in_srgb,var(--c-ink)_30%,transparent)] lg:hidden" data-slot="picker-bar">
          <span className="text-[15px] leading-5 font-medium text-ink tabular">
            {chosen.length} chosen
          </span>
          <Link href="/" className={cn(primary, "h-10 px-4 text-[14px]")}>
            Done
          </Link>
        </div>
      </div>

      <aside aria-labelledby="chosen-title" className="min-w-0 lg:sticky lg:top-6 lg:self-start lg:border-l lg:border-rule lg:pl-8" data-slot="chosen">
        <div className="flex items-baseline justify-between gap-4 max-lg:border-t max-lg:border-rule max-lg:pt-6">
          <h2 id="chosen-title" className="text-[22px] leading-7 font-bold tracking-[-0.015em] text-ink">
            Your services
          </h2>
          <span className="text-[15px] leading-6 text-ink-3 tabular" data-slot="chosen-count">
            {chosen.length}
          </span>
        </div>
        <p className="mt-1 text-[14px] leading-5 text-ink-3">{signedIn ? "Kept on your account." : "Kept in this browser, no account needed."}</p>
        {chosen.length ? (
          <ul className="mt-4 flex flex-col" aria-label="Chosen services">
            {chosen.map((name) => (
              <li key={name} className="flex items-center gap-3 border-t border-rule py-2.5 first:border-t-0">
                <CompanyAvatar organization={name} logo={names.find((n) => same(n.name, name))?.logo ?? null} size="sm" />
                <span className="min-w-0 flex-1 truncate text-[15px] leading-5 text-ink">{name}</span>
                <button type="button" onClick={() => remove(name)} aria-label={`Remove ${name}`} className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-surface hover:text-ink">
                  <X aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-[15px] leading-[22px] text-ink-2">Nothing chosen yet. Tap a name to add it.</p>
        )}
        <Link href="/" className={cn(primary, "mt-6 w-full")} data-slot="done">
          Done, show my Home
        </Link>
        <p role="status" className="mt-2 min-h-5 text-[13px] leading-5 text-red-ink empty:min-h-0">
          {error ?? ""}
        </p>
        {!signedIn && (
          <p className="mt-4 text-[14px] leading-[21px] text-ink-3">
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
