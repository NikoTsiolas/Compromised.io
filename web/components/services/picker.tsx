"use client";
// "What do you use?" (v1 layouts, #29, mock C): tap the shops, banks, apps and services you use,
// search the catalog or add a name it does not know, and see the list you are building beside it.
// Signed in, each tap is kept on the account at once (/api/services); signed out, in this browser
// (lib/watchlist.ts), the same list the incident pages' Watch button keeps. Nothing here says a
// reader was affected by anything.
import { X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { primary } from "@/components/log/controls";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import { PickGrid } from "@/components/services/pick-grid";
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

export function Picker({ names, signedIn }: { names: PickerName[]; signedIn: { csrf: string; services: Service[] } | null }) {
  const kept = useWatchlist();
  const [services, setServices] = useState<Service[]>(signedIn?.services ?? []);
  const [error, setError] = useState<string | null>(null);

  const chosen = signedIn ? services.map((s) => s.name) : kept;
  const has = (name: string) => (signedIn ? services.some((s) => same(s.name, name)) : isWatched(kept, name));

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

  const addTyped = (name: string) => {
    if (signedIn) void toggle({ name });
    else watch(name);
  };

  return (
    <div className="grid grid-cols-1 gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
      <div className="min-w-0">
        <h1 className="text-[2.125rem] leading-[2.375rem] font-semibold tracking-[-0.025em] text-ink sm:text-[2.75rem] sm:leading-[3rem]">What do you use?</h1>
        <p className="mt-3 max-w-[60ch] text-[1.0625rem] leading-[1.625rem] text-ink-2 sm:text-[1.125rem]">
          Tap the shops, banks, apps and services you use. When one of them has an incident, you will see it first on Home, with a
          plain verdict and the steps to take.
        </p>

        <div className="mt-6">
          <PickGrid
            names={names}
            has={has}
            onToggle={(entry) => void toggle(entry)}
            onAdd={addTyped}
            label={`Search ${names.length} companies and apps`}
            placeholder={`Search ${names.length} companies and apps, or type a name`}
            limit={SHOWN}
            heading
          />
        </div>
        <p className="mt-6 text-[0.875rem] leading-5 text-ink-3">Cannot find one? Type its name above and add it.</p>
        {/* the count and Done stay in reach while the grid scrolls, below the side list's width
            (the phone audit: they appeared only after four screens of names) */}
        <div className="sticky bottom-0 z-40 mt-6 -mx-4 flex items-center justify-between gap-3 border-t border-rule bg-background px-4 py-3 sm:-mx-6 sm:px-6 lg:hidden" data-slot="picker-bar">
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
          <h2 id="chosen-title" className="text-[1.375rem] leading-7 font-semibold tracking-[-0.015em] text-ink">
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
          <h3 id="picker-next" className="text-[0.9375rem] leading-[1.375rem] font-semibold text-ink">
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
