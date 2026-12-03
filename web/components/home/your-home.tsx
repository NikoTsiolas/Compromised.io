"use client";
// The top of Home for a reader who has said what they use (v1 layouts, #29, mock A), and the one
// slim prompt for a reader who has not (mock B). The owner, 2026-12-02: Home for a returning
// reader leads with their services and their state; the picker is its own page, reached from one
// slim prompt for first-time visitors.
//
// Signed in, the server hands everything over (the account's services and feed). Signed out, the
// services are the ones this browser keeps (lib/watchlist.ts) and the incidents touching them come
// from /api/for-you, which asks the API and stores nothing.
//
// Never says a reader was affected: a service "has an incident", and the verdict is for its
// customers in general. "No reports in our log" is not "safe".
import { ArrowRight, Check, Clock3 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { primary } from "@/components/log/controls";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import { LocalTime } from "@/components/feed/local-time";
import { VerdictTag } from "@/components/incident/verdict-tag";
import { PostCard } from "@/components/posts/home-posts";
import { PostPicture } from "@/components/posts/post-picture";
import type { VerdictLevel } from "@/lib/api";
import type { FeedItem } from "@/lib/feed";
import { count } from "@/lib/incident";
import { useWatchlist } from "@/lib/watchlist";
import type { LeadSteps } from "@/lib/your-home";

export type YourHomeData = {
  /** The reader's services by name. */
  services: string[];
  /** Incidents touching them, newest first, each with `because`. */
  items: FeedItem[];
  lead: LeadSteps | null;
  /** Set only for a signed-in reader who chose one. */
  displayName: string | null;
};

const ORDER: Record<VerdictLevel, number> = { act_now: 0, worth_checking: 1, not_enough_known: 2, no_action: 3 };
const FOR_YOU = 6;
const noop = () => () => {};

/** The incidents whose steps this browser has ticked (components/incident/steps.tsx keeps them),
 * by id, with the ticked step ids: sent only to our own /api/for-you to choose the lead. */
function startedHere(): Record<string, string[]> {
  const started: Record<string, string[]> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      const id = key?.match(/^compromised:steps:(\d+)$/)?.[1];
      if (!id) continue;
      const list = JSON.parse(localStorage.getItem(key!) ?? "[]") as unknown;
      if (Array.isArray(list) && list.length) started[id] = list.filter((x): x is string => typeof x === "string");
    }
  } catch {
    // storage blocked: nothing started here
  }
  return started;
}

const VISIT_KEY = "compromised:home-visit:v1";
const VISIT_SESSION = "compromised:home-visit:this-tab";

/** When this reader last opened Home in this browser before the current visit, or null on a
 * first visit. A visit lasts as long as the tab, so reloading keeps the same "new" marks. */
function useLastVisit(): number | null {
  const [last, setLast] = useState<number | null>(null);
  useEffect(() => {
    try {
      const held = sessionStorage.getItem(VISIT_SESSION);
      let previous: string | null;
      if (held !== null) previous = held || null;
      else {
        previous = localStorage.getItem(VISIT_KEY);
        sessionStorage.setItem(VISIT_SESSION, previous ?? "");
        localStorage.setItem(VISIT_KEY, new Date().toISOString());
      }
      const at = previous ? Date.parse(previous) : NaN;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the browser's storage is known only here
      if (!Number.isNaN(at)) setLast(at);
    } catch {
      // storage blocked: no "new" marks
    }
  }, []);
  return last;
}

/** When an incident last had a report: its newest source's date. */
export function latestReport(item: FeedItem): string {
  return [item.publishedAt, ...item.sources.map((s) => s.publishedAt)]
    .filter(Boolean)
    .reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a));
}

export function YourHome({ signedIn }: { signedIn: YourHomeData | null }) {
  const kept = useWatchlist();
  // The browser's list is unknown on the server: signed out, this part is drawn after hydration.
  const ready = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const [fetched, setFetched] = useState<{ key: string; data: YourHomeData } | null>(null);
  const key = kept.join("\n");

  useEffect(() => {
    if (signedIn || !kept.length) return;
    let live = true;
    fetch("/api/for-you", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ services: kept, started: startedHere() }) })
      .then((r) => (r.ok ? r.json() : { items: [], lead: null }))
      .catch(() => ({ items: [], lead: null }))
      .then((body: { items: FeedItem[]; lead: LeadSteps | null }) => {
        if (live) setFetched({ key, data: { services: kept, items: body.items, lead: body.lead, displayName: null } });
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the list
  }, [signedIn, key]);

  if (signedIn) return signedIn.services.length ? <Returning data={signedIn} signedIn /> : <FirstVisit signedIn />;
  // Most readers arrive with nothing kept: the slim prompt is drawn from the first paint, so the
  // page does not jump for them; a returning reader's own part replaces it once the list is read.
  if (!ready || !kept.length) return <FirstVisit signedIn={false} />;
  const data = fetched?.key === key ? fetched.data : null;
  return <Returning data={data ?? { services: kept, items: [], lead: null, displayName: null }} signedIn={false} loading={!data} />;
}

/** Mock B: one slim line, never a panel; on a phone one row with a short button, so the first
 * incident still shows in the first screen. */
function FirstVisit({ signedIn }: { signedIn: boolean }) {
  return (
    <section
      aria-label="Choose your services"
      className="mb-6 flex items-center justify-between gap-x-4 gap-y-3 border-b max-[359px]:flex-wrap border-rule pb-4 sm:mb-10 sm:pb-6"
      data-slot="first-visit"
    >
      <div className="min-w-0">
        <p className="text-[15px] leading-[21px] font-bold text-ink sm:text-[17px] sm:leading-6">See the apps and shops you use first</p>
        <p className="mt-0.5 text-[15px] leading-[22px] text-ink-2 max-sm:hidden">
          {signedIn
            ? "Pick them in about 20 seconds. They are kept on your account."
            : "Pick them in about 20 seconds. Kept in this browser, no account needed."}
        </p>
      </div>
      <Link href="/services" aria-label="Choose your services" className={`${primary} flex-none max-sm:h-9 max-sm:px-4 max-sm:text-[14px]`}>
        <span className="max-sm:hidden">Choose your services</span>
        <span className="sm:hidden">Choose</span>
      </Link>
    </section>
  );
}

function Returning({ data, signedIn, loading = false }: { data: YourHomeData; signedIn: boolean; loading?: boolean }) {
  const lead = data.lead ? data.items.find((i) => i.id === data.lead!.id) : undefined;
  const forYou = data.items.filter((i) => i.id !== lead?.id).slice(0, FOR_YOU);
  return (
    <div className="mb-14 flex flex-col gap-12" data-slot="your-home">
      <Glance services={data.services} items={data.items} loading={loading} />
      {lead && data.lead && <Lead item={lead} steps={data.lead} name={data.displayName} signedIn={signedIn} />}
      {forYou.length > 0 && (
        <section aria-labelledby="for-you-title" data-slot="for-you">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="for-you-title" className="text-[22px] leading-7 font-bold tracking-[-0.015em] text-ink">
              For you
            </h2>
            <Link href="/my-services" className="text-[14px] leading-5 text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
              See all
            </Link>
          </div>
          <p className="mt-1 text-[15px] leading-[22px] text-ink-3">Incidents that touch the services you chose.</p>
          <ul className={`mt-5 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 ${forYou.length > 2 ? "lg:grid-cols-3" : ""}`}>
            {forYou.map((item) => (
              <li key={item.id} className="flex min-w-0 flex-col gap-2.5">
                <Because item={item} />
                <PostCard item={item} scope="for-you" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** "Because you use SAP": the reader's own service, and how it is involved. */
function Because({ item }: { item: FeedItem }) {
  const b = item.because?.[0];
  if (!b) return null;
  const how = b.role === "victim" ? "" : b.role === "product" ? ", the software involved" : b.role === "vendor" ? ", which makes the software involved" : "";
  return (
    <p className="flex items-center gap-2 text-[13px] leading-[18px] text-ink-2" data-slot="because">
      <CompanyAvatar organization={b.name} logo={item.logo?.title === b.name ? item.logo : null} size="sm" className="!size-5" />
      <span>
        Because you use <span className="font-medium text-ink">{b.name}</span>
        {how}
      </span>
    </p>
  );
}

/** Each of the reader's services and the most pressing verdict among its incidents in our log. */
function Glance({ services, items, loading }: { services: string[]; items: FeedItem[]; loading: boolean }) {
  const lastVisit = useLastVisit();
  // Newest change first (round 1 desktop audit: Marco could not say what was new since last
  // week); services with nothing in our log keep the order they were chosen in, after the rest.
  const rows = useMemo(
    () =>
      services
        .map((name, order) => {
          const mine = items.filter((i) => i.because?.some((b) => b.name.toLowerCase() === name.toLowerCase()));
          const worst = [...mine].sort((a, b) => ORDER[a.verdict?.level ?? "no_action"] - ORDER[b.verdict?.level ?? "no_action"])[0];
          const latest = mine.map(latestReport).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
          return { name, order, worst, latest, logo: mine.find((i) => i.logo?.title === name)?.logo ?? null };
        })
        .sort((a, b) => (a.latest && b.latest ? Date.parse(b.latest) - Date.parse(a.latest) : a.latest ? -1 : b.latest ? 1 : a.order - b.order)),
    [services, items],
  );
  const asking = rows.filter((r) => r.worst?.verdict && ORDER[r.worst.verdict.level] <= 1).length;
  return (
    <section aria-labelledby="glance-title" data-slot="glance">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="glance-title" className="text-[22px] leading-7 font-bold tracking-[-0.015em] text-ink">
          Your services
        </h2>
        <Link href="/services" className="text-[14px] leading-5 text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
          Change
        </Link>
      </div>
      <p className="mt-1 text-[15px] leading-[22px] text-ink-3" aria-live="polite">
        {loading
          ? "Checking our log…"
          : asking === 0
            ? `Nothing in our log asks anything of their customers right now.`
            : `${asking} of ${services.length} ${asking === 1 ? "has an incident" : "have incidents"} that ${asking === 1 ? "asks" : "ask"} something of customers.`}
      </p>
      {/* in rem, so large text gives fewer, wider tiles instead of cut names */}
      <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))]" aria-label="Your services">
        {rows.map(({ name, worst, latest, logo }) => {
          const fresh = lastVisit !== null && latest !== null && Date.parse(latest) > lastVisit;
          const href = worst ? `/events/${worst.id}` : `/everything?company=${encodeURIComponent(name)}`;
          return (
            <li key={name}>
              <Link
                href={href}
                className="flex h-full min-w-0 flex-col gap-3 rounded-[12px] border border-rule bg-raised p-3.5 transition-colors duration-(--motion-fast) hover:border-ink-3"
                data-slot="service"
                data-state={worst?.verdict?.level ?? "none"}
                data-new={fresh || undefined}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <CompanyAvatar organization={name} logo={logo} size="sm" />
                  <span className="min-w-0 text-[15px] leading-5 font-medium [overflow-wrap:anywhere] text-ink">{name}</span>
                </span>
                {worst?.verdict ? (
                  <VerdictTag level={worst.verdict.level} label={worst.verdict.label} />
                ) : (
                  <span className="text-[13px] leading-[18px] text-ink-3">{loading ? "Checking…" : "No reports in our log"}</span>
                )}
                {latest && (
                  <span className="mt-auto flex flex-wrap items-baseline gap-x-2 text-[13px] leading-[18px]" data-slot="latest-report">
                    {fresh && <span className="font-bold text-ink" data-slot="new-since">New since your last visit</span>}
                    <span className="text-ink-3">
                      Latest report <LocalTime iso={latest} style="day" />
                    </span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function greeting(name: string | null) {
  if (!name) return null;
  const h = new Date().getHours();
  return `${h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"}, ${name}`;
}

/** The incident that most asks something of the reader's services, with its next step. */
function Lead({ item, steps, name, signedIn }: { item: FeedItem; steps: LeadSteps; name: string | null; signedIn: boolean }) {
  // the greeting uses the reader's own clock, so it is written after hydration
  const [hello, setHello] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>(steps.done ?? []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the clock and this browser's ticks are known only here
    setHello(greeting(name));
    if (!signedIn) {
      try {
        const raw = localStorage.getItem(`compromised:steps:${steps.id}`);
        const list = raw ? (JSON.parse(raw) as unknown) : [];
        if (Array.isArray(list)) setDone(list.filter((x): x is string => typeof x === "string"));
      } catch {
        // storage blocked: nothing ticked here
      }
    }
  }, [name, signedIn, steps.id]);
  const b = item.because?.[0];
  const next = steps.steps.find((s) => !done.includes(s.id));
  const left = steps.steps.filter((s) => !done.includes(s.id)).length;
  return (
    <section aria-labelledby="lead-title" className="border-t border-rule pt-8" data-slot="lead">
      {hello && <p className="text-[28px] leading-9 font-bold tracking-[-0.02em] text-ink sm:text-[34px] sm:leading-10">{hello}</p>}
      {b && (
        <p className="mt-1 text-[17px] leading-[26px] text-ink-2">
          {b.role === "victim" ? `${b.name}, one of your services, has an incident.` : `An incident involves ${b.name}, one of your services.`}{" "}
          {next ? "Here is what to do next." : "You have done every step."}
        </p>
      )}
      <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
        <PostPicture item={item} className="aspect-[16/9] rounded-[14px]" />
        <div className="flex min-w-0 flex-col gap-3">
          <h2 id="lead-title" className="text-[22px] leading-7 font-bold tracking-[-0.015em] text-balance text-ink">
            <Link href={`/events/${item.id}`} className="hover:underline hover:decoration-1 hover:underline-offset-4">
              {item.headline}
            </Link>
          </h2>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {item.verdict && <VerdictTag level={item.verdict.level} label={item.verdict.label} />}
            <span className="text-[13px] leading-[18px] text-ink-3">
              {left ? `${left} ${left === 1 ? "step" : "steps"} to take` : "Handled"}
            </span>
          </p>
        </div>
      </div>
      {next ? (
        <div className="mt-6 flex flex-col gap-4 border-y border-rule py-4 sm:flex-row sm:items-center sm:justify-between" data-slot="next-step">
          <div className="min-w-0">
            <p className="text-[16px] leading-6 font-medium text-ink">Next: {next.title}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[13px] leading-[18px] text-ink-3">
              <span className="inline-flex items-center gap-1.5">
                <Clock3 aria-hidden className="size-3.5" strokeWidth={1.75} />
                {next.effort}
              </span>
              {next.doneBy > 0 && (
                <span className="tabular">
                  {count(next.doneBy)} {next.doneBy === 1 ? "person has" : "people have"} done this
                </span>
              )}
            </p>
          </div>
          <Link href={`/events/${item.id}#event-do-part`} className={`${primary} flex-none max-sm:w-full`}>
            Continue
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      ) : (
        <p className="mt-6 inline-flex items-center gap-2 text-[15px] leading-6 text-ink-2" data-slot="next-step">
          <Check aria-hidden className="size-4" /> Every step is ticked.
        </p>
      )}
    </section>
  );
}
