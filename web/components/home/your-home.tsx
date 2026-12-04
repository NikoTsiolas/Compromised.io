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
  /** Signed in: each service's most urgent verdict as the API works it out, by name. */
  levels?: Record<string, VerdictLevel | null>;
};

const ORDER: Record<VerdictLevel, number> = { act_now: 0, worth_checking: 1, not_enough_known: 2, no_action: 3 };
const FOR_YOU = 6;
const noop = () => () => {};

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
    fetch("/api/for-you", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ services: kept }) })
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
      className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-rule pb-4 sm:mb-10 sm:pb-6"
      data-slot="first-visit"
    >
      <div className="min-w-0">
        <p className="text-[0.9375rem] leading-[1.3125rem] font-bold text-ink sm:text-[1.0625rem] sm:leading-6">See the apps and shops you use first</p>
        <p className="mt-0.5 text-[0.9375rem] leading-[1.375rem] text-ink-2 max-sm:hidden">
          {signedIn
            ? "Pick them in about 20 seconds. They are kept on your account."
            : "Pick them in about 20 seconds. Kept in this browser, no account needed."}
        </p>
      </div>
      <Link href="/services" aria-label="Choose your services" className={`${primary} flex-none max-sm:h-9 max-sm:px-4 max-sm:text-[0.875rem]`}>
        <span className="max-sm:hidden">Choose your services</span>
        <span className="sm:hidden">Choose</span>
      </Link>
    </section>
  );
}

function Returning({ data, signedIn, loading = false }: { data: YourHomeData; signedIn: boolean; loading?: boolean }) {
  const lead = data.lead ? data.items.find((i) => i.id === data.lead!.id) : undefined;
  const others = data.items.filter((i) => i.id !== lead?.id);
  // whole rows of three, never a row of one beside two empty thirds (round 4 audit): six, three,
  // or the one or two there are
  const forYou = others.slice(0, others.length >= FOR_YOU ? FOR_YOU : others.length >= 3 ? 3 : others.length);
  return (
    <div className="mb-14 flex flex-col gap-12" data-slot="your-home">
      <Glance services={data.services} items={data.items} loading={loading} levels={data.levels} />
      {lead && data.lead && <Lead item={lead} steps={data.lead} name={data.displayName} signedIn={signedIn} />}
      {forYou.length > 0 && (
        <section aria-labelledby="for-you-title" data-slot="for-you">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="for-you-title" className="text-[1.375rem] leading-7 font-semibold tracking-[-0.015em] text-ink">
              For you
            </h2>
            <Link href="/my-services" className="text-[0.875rem] leading-5 text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
              See all
            </Link>
          </div>
          <p className="mt-1 text-[0.9375rem] leading-[1.375rem] text-ink-3">Incidents that touch the services you chose.</p>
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
    <p className="flex items-center gap-2 text-[0.8125rem] leading-[1.125rem] text-ink-2" data-slot="because">
      <CompanyAvatar organization={b.name} logo={item.logo?.title === b.name ? item.logo : null} size="sm" className="!size-5" />
      <span>
        Because you use <span className="font-medium text-ink">{b.name}</span>
        {how}
      </span>
    </p>
  );
}

/** When this browser last showed Home: read once, then moved on to now, so "New" means new since
 * the visit before this one (the desktop audit: a returning reader's first question is what is
 * new since last time). Kept in this browser only. */
const VISIT_KEY = "compromised:last-visit";
function useLastVisit(): number | null {
  const [last, setLast] = useState<number | null>(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(VISIT_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- this browser's own record
      setLast(raw ? Number(raw) : null);
      localStorage.setItem(VISIT_KEY, String(Date.now()));
    } catch {
      // storage blocked: nothing is marked new
    }
  }, []);
  return last;
}

/** Each of the reader's services: the most pressing verdict among its incidents in our log, the
 * date of its latest report, and whether that is new since the last visit; new ones first. */
function Glance({
  services,
  items,
  loading,
  levels,
}: {
  services: string[];
  items: FeedItem[];
  loading: boolean;
  levels?: Record<string, VerdictLevel | null>;
}) {
  const last = useLastVisit();
  const rows = useMemo(() => {
    const list = services.map((name) => {
      const mine = items.filter((i) => i.because?.some((b) => b.name.toLowerCase() === name.toLowerCase()));
      const worst = [...mine].sort((a, b) => ORDER[a.verdict?.level ?? "no_action"] - ORDER[b.verdict?.level ?? "no_action"])[0];
      const latest = mine.reduce<string | null>((m, i) => (!m || i.publishedAt > m ? i.publishedAt : m), null);
      // signed in, the API's own level for the service wins (it sees every incident, not only
      // the newest page of the feed)
      const level = levels?.[name] ?? worst?.verdict?.level ?? null;
      return { name, worst, level, latest, logo: mine.find((i) => i.logo?.title === name)?.logo ?? null };
    });
    return list.sort((a, b) => (b.latest ?? "").localeCompare(a.latest ?? ""));
  }, [services, items, levels]);
  const isNew = (latest: string | null) => Boolean(latest && last && Date.parse(latest) > last);
  const fresh = rows.filter((r) => isNew(r.latest)).length;
  const asking = rows.filter((r) => r.level && ORDER[r.level] <= 1).length;
  return (
    <section aria-labelledby="glance-title" data-slot="glance">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="glance-title" className="text-[1.375rem] leading-7 font-semibold tracking-[-0.015em] text-ink">
          Your services
        </h2>
        <Link href="/services" className="text-[0.875rem] leading-5 text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
          Change
        </Link>
      </div>
      <p className="mt-1 text-[0.9375rem] leading-[1.375rem] text-ink-3" aria-live="polite" data-slot="glance-summary">
        {loading
          ? "Checking our log…"
          : [
              fresh > 0 ? `${fresh} with something new since your last visit.` : last ? "Nothing new since your last visit." : null,
              asking === 0
                ? "Nothing in our log asks anything of their customers right now."
                : `${asking} of ${services.length} ${asking === 1 ? "has an incident" : "have incidents"} that ${asking === 1 ? "asks" : "ask"} something of customers.`,
            ]
              .filter(Boolean)
              .join(" ")}
      </p>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(190px,1fr))]" aria-label="Your services">
        {rows.map(({ name, worst, level, latest, logo }) => {
          const href = worst ? `/events/${worst.id}` : `/everything?company=${encodeURIComponent(name)}`;
          const fresh = isNew(latest);
          return (
            <li key={name}>
              <Link
                href={href}
                className="flex h-full min-w-0 flex-col gap-2.5 rounded-[12px] border border-rule bg-raised p-3.5 transition-colors duration-(--motion-fast) hover:border-ink-3"
                data-slot="service"
                data-state={level ?? "none"}
                data-new={fresh || undefined}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <CompanyAvatar organization={name} logo={logo} size="sm" />
                  <span className="min-w-0 text-[0.9375rem] leading-5 font-medium break-words text-ink">{name}</span>
                </span>
                {level ? (
                  <VerdictTag level={level} />
                ) : (
                  <span className="text-[0.8125rem] leading-[1.125rem] text-ink-3">{loading ? "Checking…" : "No reports in our log"}</span>
                )}
                {latest && (
                  <span className="flex items-center gap-1.5 text-[0.75rem] leading-4 text-ink-3">
                    {fresh && <span className="rounded-[4px] bg-ink px-1.5 py-px text-[0.6875rem] font-bold text-background">New</span>}
                    Latest report <LocalTime iso={latest} style="day" />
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
      {hello && <p className="text-[1.75rem] leading-9 font-bold tracking-[-0.02em] text-ink sm:text-[2.125rem] sm:leading-10">{hello}</p>}
      {b && (
        <p className="mt-1 text-[1.0625rem] leading-[1.625rem] text-ink-2">
          {b.role === "victim" ? `${b.name}, one of your services, has an incident.` : `An incident involves ${b.name}, one of your services.`}{" "}
          {next ? "Here is what to do next." : "You have done every step."}
        </p>
      )}
      <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
        <PostPicture item={item} className="aspect-[16/9] rounded-[14px]" />
        <div className="flex min-w-0 flex-col gap-3">
          <h2 id="lead-title" className="text-[1.375rem] leading-7 font-semibold tracking-[-0.015em] text-balance text-ink">
            <Link href={`/events/${item.id}`} className="hover:underline hover:decoration-1 hover:underline-offset-4">
              {item.headline}
            </Link>
          </h2>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {item.verdict && <VerdictTag level={item.verdict.level} label={item.verdict.label} />}
            <span className="text-[0.8125rem] leading-[1.125rem] text-ink-3">
              {left ? `${left} ${left === 1 ? "step" : "steps"} to take` : "Handled"}
            </span>
          </p>
        </div>
      </div>
      {next ? (
        <div className="mt-6 flex flex-col gap-4 border-y border-rule py-4 sm:flex-row sm:items-center sm:justify-between" data-slot="next-step">
          <div className="min-w-0">
            <p className="text-[1rem] leading-6 font-medium text-ink">Next: {next.title}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[0.8125rem] leading-[1.125rem] text-ink-3">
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
            {done.length ? "Continue" : "Start"}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </div>
      ) : (
        <p className="mt-6 inline-flex items-center gap-2 text-[0.9375rem] leading-6 text-ink-2" data-slot="next-step">
          <Check aria-hidden className="size-4" /> Every step is ticked.
        </p>
      )}
    </section>
  );
}
