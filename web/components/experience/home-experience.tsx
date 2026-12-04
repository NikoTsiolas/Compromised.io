"use client";
// Home in the prototype, round 2 (2026-12-03; branch claude/home-experience, not picked yet). The
// owner on round 1: "looks like shit", "the header should have widgets", "i like the globe",
// "the middle one should be about the user", "each post should invoke action", "fun, friendly,
// known", pointing at a streaming-app home ("Open", "FilScreen") for the vibe, not the look.
//
//   Widgets: This week (the globe) · You (services, then the next step; the picker on a first
//            visit) · Continue, or what most people did this week.
//   Hero:    the one incident that most asks something of the reader, with one button.
//   Rows:    sideways rows of tiles by what to do (For your services, Act now, Update now, …),
//            each tile with one filled button that is its action (act.tsx).
//   Feed:    then the rest of the log in one column (feed-card.tsx, after komoot's feed card),
//            which settles a little right of centre as it scrolls in ("reading" in globals.css).
//
// Kept: a signed-in reader's services, ticks and responses on their account; a signed-out
// reader's in this browser. "Done" and "Got it" are kept in this browser. The incidents touching
// the services come from /api/for-you, which stores nothing. Never says a reader is safe or hit.
import { ArrowRight, ChevronLeft, ChevronRight, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { CheckKey } from "@/components/bencho-pro/check-key";
import { Develop } from "@/components/bencho-pro/develop";
import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { WeekGlobe } from "@/components/bencho-pro/week-globe";
import { ActContext, verbFor, type Act } from "@/components/experience/act";
import { RollingNumber } from "@/components/experience/rolling-number";
import { FeedCard } from "@/components/experience/feed-card";
import { ShareSheet } from "@/components/experience/share-sheet";
import { readTicks, StepsSheet, useIncidentSteps, useTicks } from "@/components/experience/steps-sheet";
import { ActionButton, HeroStory, StoryTile, SubjectTitle, titleOf } from "@/components/experience/tile";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import type { PickerName } from "@/components/services/picker";
import type { VerdictLevel } from "@/lib/api";
import type { Service } from "@/lib/account";
import type { FeedItem, Logo } from "@/lib/feed";
import { count, VERDICT } from "@/lib/incident";
import { photoOf } from "@/lib/post";
import { cn } from "@/lib/utils";
import { toggleWatch, useWatchlist, watch } from "@/lib/watchlist";
import type { LeadSteps } from "@/lib/your-home";

export type HomeSignedIn = {
  csrf: string;
  services: Service[];
  items: FeedItem[];
  lead: LeadSteps | null;
  /** Incidents the reader started and has not finished, newest first. */
  started: string[];
};

export type WeekPlace = { lat: number; lon: number; name: string; count: number };

type Mine = { key: string; items: FeedItem[]; lead: LeadSteps | null };

const ORDER: Record<VerdictLevel, number> = { act_now: 0, worth_checking: 1, not_enough_known: 2, no_action: 3 };
const ASKS = (l: VerdictLevel | null | undefined) => l === "act_now" || l === "worth_checking";
const WEEK = 7 * 24 * 3600 * 1000;
const HANDLED_KEY = "compromised:handled:v1";
const noop = () => () => {};
const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;

const widget = "flex min-w-0 flex-col rounded-[20px] border border-rule bg-raised p-4 sm:p-5";
const widgetTitle = "text-[0.8125rem] leading-[1.125rem] font-bold text-ink-3";

function readList(key: string): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function writeList(key: string, list: string[]) {
  try {
    if (list.length) localStorage.setItem(key, JSON.stringify(list));
    else localStorage.removeItem(key);
  } catch {
    // storage refused: it lasts as long as the page
  }
}

/** The newest incident that asks something of customers, the most pressing first. */
function pickLead(items: FeedItem[], handled: string[]): FeedItem | undefined {
  return items
    .filter((i) => ASKS(i.verdict?.level) && !handled.includes(i.id))
    .sort((a, b) => ORDER[a.verdict!.level] - ORDER[b.verdict!.level] || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))[0];
}

/** Tiles per row: enough to browse sideways; the rest of the log goes on in the column below. */
const ROW_MAX = 6;

/** The fewest tiles worth a sideways row; a shorter one goes on in the column below instead. */
const ROW_MIN = 3;

/** How far into the catalog counts as everyday: it lists the apps, shops and services people use
 * first (the API's people_use order), then the rest. */
const CONSUMER = 120;

/** The log's featured incident for a reader with no services of their own: the most pressing
 * verdict that has a real picture, about the most widely used organisation (the catalog lists
 * the apps and services people use first), newest first (the lead's review, 2026-12-03: a
 * picture-less, niche product led for everyone). None when no such incident has a picture. */
function featured(feed: FeedItem[], handled: string[], catalog: PickerName[]): FeedItem | undefined {
  const rank = (i: FeedItem) => {
    // who was hit or the product itself, never only its maker: ".NET developers targeted" is not
    // about Microsoft's customers (the lead's review, 2026-12-03)
    const names = [...(i.victims ?? []).map((v) => v.name), ...(i.products ?? [])];
    return Math.min(...names.map((n) => catalog.findIndex((c) => same(c.name, n))).filter((x) => x >= 0 && x < CONSUMER), 9999);
  };
  const open = feed.filter((i) => i.verdict && !handled.includes(i.id) && i.verdict.level !== "not_enough_known" && photoOf(i));
  const order = (a: FeedItem, b: FeedItem) =>
    ORDER[a.verdict!.level] - ORDER[b.verdict!.level] || Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  // a widely used consumer service or product first; otherwise the most pressing with a picture.
  // Never a featured block without a real picture: with none, the first row leads instead.
  const consumer = open.filter((i) => rank(i) < 9999);
  return [...(consumer.length ? consumer : open)].sort(order)[0];
}

/** The rows under the hero, in order; an incident shows in the first row it fits and nowhere
 * else, and a row with fewer than three is not drawn (its incidents stay for the column below). */
export function rowsOf(input: { mine: FeedItem[]; feed: FeedItem[]; tabs: Record<string, FeedItem[]>; skip: string[] }) {
  const seen = new Set(input.skip);
  const defs: { id: string; title: string; line: string; href: string; list: FeedItem[] }[] = [
    { id: "mine", title: "For your services", line: "Incidents that name something you use.", href: "/my-services", list: input.mine },
    { id: "act-now", title: "Act now", line: "Customers of these are being asked to do something.", href: "/everything", list: input.feed.filter((i) => i.verdict?.level === "act_now") },
    { id: "update-now", title: "Update now", line: "A fix is out. Installing it is the whole job.", href: "/t/update-now", list: input.tabs["update-now"] ?? [] },
    { id: "under-attack", title: "Being attacked right now", line: "Flaws criminals are already using.", href: "/t/being-exploited", list: input.tabs["under-attack"] ?? [] },
    { id: "breaches", title: "Data breaches", line: "Where customer information got out.", href: "/t/breaches", list: input.tabs.breaches ?? [] },
    { id: "ransomware", title: "Ransomware", line: "Organisations locked out of their own systems.", href: "/t/ransomware", list: input.tabs.ransomware ?? [] },
  ];
  const rows: { id: string; title: string; line: string; href: string; items: FeedItem[] }[] = [];
  for (const { list, ...row } of defs) {
    // pictures first; and one picture-less tile per maker, so a row never shows the same solid
    // tile four times (the lead's review, 2026-12-03: four "Microsoft" flaw tiles read as one)
    const makers = new Set<string>();
    const items = [...list]
      .filter((i) => !seen.has(i.id))
      .sort((a, b) => Number(Boolean(photoOf(b))) - Number(Boolean(photoOf(a))))
      .filter((i) => {
        if (photoOf(i)) return true;
        const maker = (i.vendor ?? i.vendors?.[0] ?? i.organization ?? i.id).toLowerCase();
        if (makers.has(maker)) return false;
        makers.add(maker);
        return true;
      })
      .slice(0, ROW_MAX);
    // the reader's own row is drawn even with one or two: it is about them
    if (items.length < (row.id === "mine" ? 1 : ROW_MIN)) continue;
    items.forEach((i) => seen.add(i.id));
    rows.push({ ...row, items });
  }
  // rows with pictures come before rows of picture-less tiles; the reader's own row stays first
  const share = (r: (typeof rows)[number]) => (r.id === "mine" ? 2 : r.items.filter((i) => photoOf(i)).length / r.items.length);
  return rows.map((r, i) => ({ r, i })).sort((a, b) => share(b.r) - share(a.r) || a.i - b.i).map(({ r }) => r);
}

export function HomeExperience({
  feed,
  tabs,
  signedIn,
  catalog,
  week,
  now,
}: {
  feed: FeedItem[];
  tabs: Record<string, FeedItem[]>;
  signedIn: HomeSignedIn | null;
  catalog: PickerName[];
  week: { total: number; places: WeekPlace[] };
  now: number;
}) {
  const kept = useWatchlist();
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const [accountServices, setAccountServices] = useState<Service[]>(signedIn?.services ?? []);
  const names = useMemo(() => (signedIn ? accountServices.map((s) => s.name) : ready ? kept : []), [signedIn, accountServices, kept, ready]);
  const key = names.join("\n");
  const initialKey = signedIn ? signedIn.services.map((s) => s.name).join("\n") : null;
  const [mine, setMine] = useState<Mine | null>(signedIn ? { key: initialKey!, items: signedIn.items, lead: signedIn.lead } : null);
  const [picking, setPicking] = useState(false);
  const [firstVisit, setFirstVisit] = useState(false);
  const [handled, setHandled] = useState<string[]>([]);
  const [sharing, setSharing] = useState<FeedItem | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- this browser's records are read after hydration
    setHandled(readList(HANDLED_KEY));
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- known only once this browser's list is read
    if (ready && !signedIn && !kept.length) setFirstVisit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- decided once
  }, [ready]);

  // The incidents touching the chosen services, fetched again shortly after the last tap.
  useEffect(() => {
    if (!names.length || mine?.key === key) return;
    let live = true;
    const t = window.setTimeout(() => {
      fetch("/api/for-you", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ services: names }) })
        .then((r) => (r.ok ? r.json() : { items: [], lead: null }))
        .catch(() => ({ items: [], lead: null }))
        .then((body: { items: FeedItem[]; lead: LeadSteps | null }) => {
          if (live) setMine({ key, items: body.items, lead: body.lead });
        });
    }, 350);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for the list
  }, [key]);

  const current = names.length && mine?.key === key ? mine : null;
  const loading = names.length > 0 && !current;
  const items = useMemo(() => current?.items ?? [], [current]);

  const toggleService = useCallback(
    async (entry: { name: string; key?: string | null }) => {
      if (!signedIn) return toggleWatch(entry.name);
      setError(null);
      const existing = accountServices.find((s) => same(s.name, entry.name));
      const response = await fetch("/api/services", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(existing ? { action: "remove", id: existing.id, csrf: signedIn.csrf } : { action: "add", ...(entry.key ? { key: entry.key } : { name: entry.name }), csrf: signedIn.csrf }),
      }).catch(() => null);
      if (!response?.ok) return setError("That did not save. Please try again in a moment.");
      const answer = (await response.json()) as { services?: Service[] } & Partial<Service>;
      if (existing) setAccountServices(answer.services ?? accountServices.filter((s) => s.id !== existing.id));
      else if (answer.id) setAccountServices((list) => [...list, answer as Service]);
    },
    [signedIn, accountServices],
  );
  const has = useCallback((name: string) => names.some((n) => same(n, name)), [names]);

  const markDone = useCallback(
    (item: FeedItem, done: boolean) => {
      setHandled((list) => {
        const next = done ? [...new Set([...list, item.id])] : list.filter((id) => id !== item.id);
        writeList(HANDLED_KEY, next);
        return next;
      });
      if (signedIn)
        void fetch("/api/engage", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: done ? "react" : "unreact", event: Number(item.id), kind: "done", csrf: signedIn.csrf }),
        }).catch(() => null);
    },
    [signedIn],
  );

  const respondUseful = useCallback(
    async (item: FeedItem, on: boolean): Promise<number | null> => {
      if (!signedIn) return null;
      const r = await fetch("/api/engage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: on ? "react" : "unreact", event: Number(item.id), kind: "useful", csrf: signedIn.csrf }),
      }).catch(() => null);
      if (!r?.ok) return null;
      return ((await r.json()) as { reactions: { useful: number } }).reactions.useful;
    },
    [signedIn],
  );

  const act: Act = useMemo(
    () => ({
      handled,
      followed: (item) => {
        const n = followName(item);
        return Boolean(n && has(n));
      },
      share: setSharing,
      mark: markDone,
      run: (item) => {
        const verb = verbFor(item, false);
        if (verb.kind === "steps") return setSheet(item.id);
        if (verb.kind === "follow") {
          const n = followName(item);
          if (n) void toggleService({ name: n });
          return;
        }
        if (verb.kind === "ack") return markDone(item, !handled.includes(item.id));
        if (verb.kind === "share") return setSharing(item);
      },
    }),
    [handled, has, toggleService, markDone],
  );

  /* ── each service: its most pressing verdict, and whether it is handled ── */
  const board = useMemo(
    () =>
      names.map((name) => {
        const theirs = items.filter((i) => i.because?.some((b) => same(b.name, name)));
        const level =
          (signedIn ? accountServices.find((s) => same(s.name, name))?.level : null) ??
          [...theirs].sort((a, b) => ORDER[a.verdict?.level ?? "no_action"] - ORDER[b.verdict?.level ?? "no_action"])[0]?.verdict?.level ??
          null;
        const asking = theirs.filter((i) => ASKS(i.verdict?.level));
        const logo: Logo | null = catalog.find((c) => same(c.name, name))?.logo ?? theirs.find((i) => i.logo?.title === name)?.logo ?? null;
        return {
          name,
          level,
          logo,
          href: (asking[0] ?? theirs[0]) ? `/events/${(asking[0] ?? theirs[0]).id}` : null,
          handled: asking.length > 0 && asking.every((i) => handled.includes(i.id)),
        };
      }),
    [names, items, signedIn, accountServices, catalog, handled],
  );

  const since = now - WEEK;
  const mineThisWeek = items.filter((i) => Date.parse(i.publishedAt) >= since).length;
  const open = items.filter((i) => ASKS(i.verdict?.level) && !handled.includes(i.id));

  // the hero: the reader's own most pressing open incident, else the log's
  const hero = (names.length ? pickLead(items.filter((i) => photoOf(i)), handled) : undefined) ?? featured(feed, handled, catalog);
  const heroNote = hero ? (hero.because?.[0] ? `Most important for you · you use ${hero.because[0].name}` : (hero.verdict && ASKS(hero.verdict.level) ? "Asks something of customers" : "Featured")) : "";
  const rows = rowsOf({ mine: items, feed, tabs, skip: hero ? [hero.id] : [] });
  // the single column below the rows: the rest of the log, each incident shown once on the page
  const shown = new Set([hero?.id, ...rows.flatMap((r) => r.items.map((i) => i.id))]);
  const stream = feed.filter((i) => !shown.has(i.id)).slice(0, 20);

  /* ── Continue: incidents with some steps ticked and some left ── */
  const [started, setStarted] = useState<string[]>([]);
  useEffect(() => {
    if (!ready) return;
    if (signedIn) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the account's own list
      setStarted(signedIn.started.slice(0, 4));
      return;
    }
    const ids: string[] = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k?.startsWith("compromised:steps:")) ids.push(k.slice("compromised:steps:".length));
      }
    } catch {
      // storage refused
    }
    setStarted(ids.filter((id) => /^\d+$/.test(id) && readTicks(id).length > 0).slice(0, 4));
  }, [ready, signedIn, touched]);

  const leadItem = current?.lead ? (items.find((i) => i.id === current.lead!.id) ?? null) : null;

  return (
    <ActContext.Provider value={act}>
      <div className="flex flex-col gap-10 sm:gap-12">
        <section aria-label="At a glance" className="grid grid-cols-2 gap-3 lg:grid-cols-12" data-slot="widgets">
          <div className="col-span-2 lg:order-2 lg:col-span-6">
            <YouWidget
              ready={ready}
              picking={picking || firstVisit || !names.length}
              board={board}
              loading={loading}
              catalog={catalog}
              has={has}
              toggle={toggleService}
              onPick={() => setPicking(true)}
              onDone={() => {
                setPicking(false);
                setFirstVisit(false);
              }}
              signedIn={signedIn}
              error={error}
              open={open.length}
              lead={current?.lead ?? null}
              leadItem={leadItem}
              onFinished={(item) => {
                markDone(item, true);
                setTouched((n) => n + 1);
              }}
              onTick={() => setTouched((n) => n + 1)}
              names={names}
            />
          </div>
          <div className="lg:order-1 lg:col-span-3">
            <WeekWidget week={week} mine={names.length ? (loading ? null : mineThisWeek) : null} />
          </div>
          <div className="lg:order-3 lg:col-span-3">
            <RightWidget started={started.filter((id) => !handled.includes(id))} feed={feed} since={since} csrf={signedIn?.csrf ?? null} onOpen={setSheet} />
          </div>
        </section>

        {hero && (
          <Develop>
            <HeroStory item={hero} note={heroNote} />
          </Develop>
        )}

        {rows.map((row) => (
          <Row key={row.id} id={row.id} title={row.title} line={row.line} href={row.href} count={row.items.length}>
            {row.items.map((item) => (
              <li key={item.id} className="w-[78vw] max-w-[300px] flex-none snap-start sm:w-[280px]">
                <StoryTile item={item} />
              </li>
            ))}
          </Row>
        ))}

        {stream.length > 0 && (
          <section aria-labelledby="feed-title" className="reading flex w-full max-w-[720px] flex-col gap-6 self-center" data-slot="feed">
            <h2 id="feed-title" className="text-[1.375rem] leading-7 font-bold tracking-[-0.015em] text-ink">
              Everything else, newest first
            </h2>
            <ol className="flex flex-col gap-6">
              {stream.map((item) => (
                <li key={item.id}>
                  <FeedCard item={item} canRespond={Boolean(signedIn)} respond={respondUseful} />
                </li>
              ))}
            </ol>
          </section>
        )}

        <Link href="/everything" className="inline-flex items-center gap-2 self-center rounded-full border border-rule px-5 py-2.5 text-[0.9375rem] leading-5 font-medium text-ink hover:border-ink-3" data-slot="see-everything">
          See everything in the log
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      </div>
      <ShareSheet item={sharing} onClose={() => setSharing(null)} />
      <StepsSheet
        id={sheet}
        csrf={signedIn?.csrf ?? null}
        onClose={() => {
          setSheet(null);
          setTouched((n) => n + 1);
        }}
        onFinished={(item) => markDone(item, true)}
      />
    </ActContext.Provider>
  );
}

const followName = (item: FeedItem) => item.victims?.[0]?.name ?? item.organization ?? null;

/* ══ A sideways row ═══════════════════════════════════════════════ */
function Row({ id, title, line, href, count: n, children }: { id: string; title: string; line: string; href: string; count: number; children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const page = (dir: 1 | -1) =>
    list.current?.scrollBy({ left: dir * list.current.clientWidth * 0.9, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return (
    <Develop as="div">
      <section aria-labelledby={`row-${id}`} data-slot="row" data-row={id}>
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 id={`row-${id}`} className="text-[1.375rem] leading-7 font-bold tracking-[-0.015em] text-ink">
              {title} <span className="font-medium text-ink-3 tabular">{n}</span>
            </h2>
            <p className="mt-0.5 text-[0.9375rem] leading-[1.375rem] text-ink-2">{line}</p>
          </div>
          <div className="flex flex-none items-center gap-1">
            <button type="button" onClick={() => page(-1)} aria-label={`Back in ${title}`} className="grid size-9 place-items-center rounded-full border border-rule text-ink-2 hover:border-ink-3 hover:text-ink max-sm:hidden">
              <ChevronLeft aria-hidden className="size-4" />
            </button>
            <button type="button" onClick={() => page(1)} aria-label={`More in ${title}`} className="grid size-9 place-items-center rounded-full border border-rule text-ink-2 hover:border-ink-3 hover:text-ink max-sm:hidden">
              <ChevronRight aria-hidden className="size-4" />
            </button>
            <Link href={href} className="ml-2 inline-flex h-9 items-center rounded-full px-3 text-[0.875rem] font-medium text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
              See all
            </Link>
          </div>
        </div>
        <ul ref={list} className="-mx-4 mt-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:-mx-8 lg:scroll-px-8 lg:px-8" aria-label={title}>
          {children}
        </ul>
      </section>
    </Develop>
  );
}

/* ══ Left: This week ══════════════════════════════════════════════ */
function WeekWidget({ week, mine }: { week: { total: number; places: WeekPlace[] }; mine: number | null }) {
  const top = [...week.places].sort((a, b) => b.count - a.count).slice(0, 3);
  const label = `A turning globe marking where this week's ${week.places.length} placed organisations are based`;
  return (
    <section aria-labelledby="week-title" className={cn(widget, "relative h-full overflow-hidden")} data-slot="week-box">
      <h2 id="week-title" className={widgetTitle}>
        This week
      </h2>
      <div className="mt-1 flex items-center justify-between gap-2">
        <p className="text-[2.5rem] leading-none font-bold tracking-[-0.03em] text-ink" data-slot="week-count">
          <RollingNumber value={week.total} />
        </p>
        <div style={{ ["--glb-mark" as string]: "var(--c-red, #ff0000)" }} className="-my-2 -mr-2 flex-none">
          <span className="sm:hidden">
            <WeekGlobe size={84} places={week.places} label={label} />
          </span>
          <span className="max-sm:hidden">
            <WeekGlobe size={128} places={week.places} label={label} />
          </span>
        </div>
      </div>
      <p className="text-[0.875rem] leading-5 text-ink-2">{week.total ? `new ${week.total === 1 ? "incident" : "incidents"} in the log` : "Nothing new logged this week"}</p>
      {mine !== null && mine > 0 && (
        <p className="mt-1 text-[0.875rem] leading-5 font-bold text-ink" data-slot="week-mine">
          {mine === 1 ? "1 of them names" : `${mine} of them name`} something you use
        </p>
      )}
      {top.length > 0 && (
        <ul className="mt-auto flex flex-col gap-1 pt-3 text-[0.8125rem] leading-[1.125rem] text-ink-2 max-sm:hidden" aria-label="Where, most first">
          {top.map((p) => (
            <li key={p.name} className="flex justify-between gap-2">
              <span className="truncate">{p.name}</span>
              <span className="text-ink-3 tabular">{p.count}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ══ Right: Continue, or what most people did ═════════════════════ */
function RightWidget({ started, feed, since, csrf, onOpen }: { started: string[]; feed: FeedItem[]; since: number; csrf: string | null; onOpen: (id: string) => void }) {
  const first = useIncidentSteps(started[0] ?? null);
  const { ticks } = useTicks(started[0] ?? null, first?.steps?.done ?? null, csrf);
  const total = first?.steps?.steps.length ?? 0;
  const left = total - (first?.steps?.steps.filter((s) => ticks.includes(s.id)).length ?? 0);

  if (started.length && first && left > 0)
    return (
      <section aria-labelledby="right-title" className={cn(widget, "h-full")} data-slot="right-box" data-kind="continue">
        <h2 id="right-title" className={widgetTitle}>
          Continue
        </h2>
        <p className="mt-2 line-clamp-3 text-[0.9375rem] leading-[1.3125rem] font-bold text-ink">
          <SubjectTitle item={first.item} />
        </p>
        <p className="mt-1 text-[0.8125rem] leading-[1.125rem] text-ink-3" data-slot="steps-left">
          {left} of {total} {total === 1 ? "step" : "steps"} left
        </p>
        <button type="button" onClick={() => onOpen(first.item.id)} className="mt-auto inline-flex h-10 items-center justify-center gap-2 rounded-full bg-ink px-4 text-[0.875rem] font-bold text-background active:scale-[0.98]" data-slot="continue">
          Continue
          <ArrowRight aria-hidden className="size-4" />
        </button>
      </section>
    );

  const week = feed.filter((i) => Date.parse(i.publishedAt) >= since);
  const pool = week.length ? week : feed;
  const top = (f: (i: FeedItem) => number) => [...pool].sort((a, b) => f(b) - f(a))[0];
  const done = top((i) => i.reactions?.done ?? 0);
  const read = top((i) => i.views ?? 0);
  const lead = pickLead(feed, []);
  const pick =
    done && (done.reactions?.done ?? 0) > 0
      ? { item: done, title: "Most done this week", n: done.reactions!.done, words: (n: number) => (n === 1 ? "person did this" : "people did this") }
      : read && (read.views ?? 0) > 0
        ? { item: read, title: "Most read this week", n: read.views ?? 0, words: (n: number) => (n === 1 ? "read" : "reads") }
        : lead
          ? { item: lead, title: "Newest to act on", n: 0, words: () => "" }
          : null;
  if (!pick) return <section aria-label="Most done this week" className={cn(widget, "h-full")} data-slot="right-box" />;
  return (
    <section aria-labelledby="right-title" className={cn(widget, "h-full")} data-slot="right-box" data-kind={pick.title}>
      <h2 id="right-title" className={widgetTitle}>
        {pick.title}
      </h2>
      <div className="mt-2 flex items-start gap-2.5">
        {pick.item.logo && <CompanyAvatar organization={pick.item.logo.title} logo={pick.item.logo} size="sm" />}
        <Link href={`/events/${pick.item.id}`} className="line-clamp-3 text-[0.9375rem] leading-[1.3125rem] font-bold text-ink hover:underline">
          <SubjectTitle item={pick.item} />
        </Link>
      </div>
      {pick.n > 0 && (
        <p className="mt-1.5 text-[0.8125rem] leading-[1.125rem] text-ink-3">
          <span className="font-bold text-ink">
            <RollingNumber value={pick.n} />
          </span>{" "}
          {pick.words(pick.n)}
        </p>
      )}
      <div className="mt-auto pt-3">
        <ActionButton item={pick.item} className="w-full" />
      </div>
    </section>
  );
}

/* ══ Middle: You ══════════════════════════════════════════════════ */
type BoardRow = { name: string; level: VerdictLevel | null; logo: Logo | null; href: string | null; handled: boolean };

function VerdictMark({ level }: { level: VerdictLevel | null }) {
  if (!level) return null;
  const v = VERDICT[level];
  const Icon = v.icon;
  const unknown = level === "not_enough_known";
  return (
    <span
      className={cn("verdict absolute -top-1 -right-1 grid size-[18px] place-items-center rounded-[6px] ring-2 ring-(--c-raised)", unknown ? "border border-dashed border-ink-3 bg-raised text-ink-3" : "verdict-mark text-background")}
      data-level={level}
      title={v.label}
    >
      <Icon aria-hidden className="size-[11px]" strokeWidth={2.75} />
    </span>
  );
}

const SHOWN = 8;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

type YouProps = {
  ready: boolean;
  picking: boolean;
  board: BoardRow[];
  loading: boolean;
  catalog: PickerName[];
  has: (name: string) => boolean;
  toggle: (entry: { name: string; key?: string | null }) => void;
  onPick: () => void;
  onDone: () => void;
  signedIn: HomeSignedIn | null;
  error: string | null;
  open: number;
  lead: LeadSteps | null;
  leadItem: FeedItem | null;
  onFinished: (item: FeedItem) => void;
  onTick: () => void;
  names: string[];
};

function YouWidget(p: YouProps) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const offered = useMemo(
    () => (q ? p.catalog.filter((c) => c.name.toLowerCase().includes(q) || c.aliases.some((a) => a.toLowerCase().includes(q))) : p.catalog.filter((c) => c.logo)).slice(0, SHOWN),
    [p.catalog, q],
  );
  const known = q && p.catalog.some((c) => c.name.toLowerCase() === q || c.aliases.some((a) => a.toLowerCase() === q));
  const add = () => {
    if (p.signedIn) p.toggle({ name: query.trim() });
    else watch(query.trim());
    setQuery("");
  };
  const [hello, setHello] = useState<string | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the reader's own clock
  useEffect(() => setHello(greeting()), []);

  const top = p.picking ? (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="you-title" className="text-[1.375rem] leading-7 font-bold tracking-[-0.015em] text-ink">
          What do you use?
        </h2>
        {p.board.length > 0 && (
          <button type="button" onClick={p.onDone} className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-[0.875rem] font-bold text-background" data-slot="picker-done">
            Done · {p.board.length}
          </button>
        )}
      </div>
      <p className="mt-0.5 text-[0.875rem] leading-5 text-ink-3">Tap the apps, shops and banks you use. {p.signedIn ? "Kept on your account." : "Kept in this browser, no account needed."}</p>
      <label className="mt-3 flex h-10 items-center gap-2 rounded-full border border-rule bg-background pr-1 pl-3.5 focus-within:border-ink">
        <Search aria-hidden className="size-4 flex-none text-ink-3" strokeWidth={1.75} />
        <span className="sr-only">Find a company or app</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && q && !known) {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Search, or type a name"
          maxLength={100}
          className="min-w-0 flex-1 bg-transparent text-[0.9375rem] text-ink outline-none placeholder:text-ink-3"
        />
        {q && (
          <button type="button" onClick={() => setQuery("")} aria-label="Clear the search" className="grid size-8 place-items-center rounded-full text-ink-3 hover:text-ink">
            <X aria-hidden className="size-4" />
          </button>
        )}
      </label>
      <ul className="mt-3 grid grid-cols-4 gap-1 sm:grid-cols-8" aria-label="Companies and apps">
        {offered.map((c) => {
          const on = p.has(c.name);
          const row = p.board.find((r) => same(r.name, c.name));
          return (
            <li key={c.key}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => p.toggle({ name: c.name, key: c.catalogKey })}
                className={cn("relative flex w-full min-w-0 flex-col items-center gap-1.5 rounded-[12px] border px-1 py-2.5 transition-colors duration-(--motion-fast)", on ? "border-ink" : "border-transparent hover:bg-[color-mix(in_srgb,var(--c-ink)_5%,transparent)]")}
                data-slot="pick"
              >
                <span className="relative">
                  <CompanyAvatar organization={c.name} logo={c.logo} />
                  {on && <VerdictMark level={row?.level ?? null} />}
                </span>
                <span className="line-clamp-1 w-full text-center text-[0.75rem] leading-4 text-ink-2">{c.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {q && !known && (
        <button type="button" onClick={add} className="mt-2 inline-flex items-center gap-1.5 self-start text-[0.8125rem] leading-5 font-medium text-ink underline decoration-rule underline-offset-4" data-slot="add-typed">
          <Plus aria-hidden className="size-3.5" />
          Add &ldquo;{query.trim()}&rdquo;
        </button>
      )}
    </>
  ) : (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="you-title" className="text-[1.375rem] leading-7 font-bold tracking-[-0.015em] text-ink" data-slot="greeting">
          {hello ?? "Your services"}
        </h2>
        <button type="button" onClick={p.onPick} className="text-[0.875rem] leading-5 text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
          Change
        </button>
      </div>
      <ul className="mt-3 grid grid-cols-4 gap-1 sm:grid-cols-8" aria-label="Your services">
        {p.board.slice(0, SHOWN).map((row) => (
          <li key={row.name}>
            <ServiceTile row={row} />
          </li>
        ))}
      </ul>
      {p.board.length > SHOWN && (
        <Link href="/my-services" className="mt-1 self-start text-[0.8125rem] leading-5 text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
          All {p.board.length}
        </Link>
      )}
    </>
  );

  return (
    <section aria-labelledby="you-title" className={cn(widget, "h-full")} data-slot="you-box" data-mode={p.picking ? "picker" : "board"}>
      {top}
      <div className="mt-auto border-t border-rule pt-4" data-slot="you-next">
        <NextStep {...p} />
      </div>
      <p role="status" className="mt-2 text-[0.8125rem] leading-5 text-red-ink empty:hidden">
        {p.error ?? ""}
      </p>
    </section>
  );
}

function ServiceTile({ row }: { row: BoardRow }) {
  const label = `${row.name}: ${row.level ? VERDICT[row.level].label : "no reports in our log"}${row.handled ? ", handled" : ""}`;
  const inner = (
    <>
      <span className="relative">
        <CompanyAvatar organization={row.name} logo={row.logo} />
        <VerdictMark level={row.level} />
      </span>
      <span className="line-clamp-1 w-full text-center text-[0.75rem] leading-4 text-ink-2">{row.name}</span>
      {row.handled && <HandledStamp />}
    </>
  );
  const cls = "hst-tile relative flex min-w-0 flex-col items-center gap-1.5 rounded-[12px] px-1 py-2.5 transition-colors duration-(--motion-fast)";
  return row.href ? (
    <Link href={row.href} aria-label={label} className={cn(cls, "hover:bg-[color-mix(in_srgb,var(--c-ink)_5%,transparent)]")} data-slot="service" data-level={row.level ?? "none"} data-handled={row.handled || undefined}>
      {inner}
    </Link>
  ) : (
    <span aria-label={label} role="img" className={cls} data-slot="service" data-level={row.level ?? "none"}>
      {inner}
    </span>
  );
}

/** The one open step for the reader, ticked in place. */
function NextStep(p: YouProps) {
  const id = p.lead?.id ?? null;
  const { ticks, set, error } = useTicks(id, p.lead?.done ?? null, p.signedIn?.csrf ?? null);
  const quiet = "flex items-center gap-3 text-[0.9375rem] leading-[1.375rem] text-ink-2";
  const ghost = <span aria-hidden className="size-10 flex-none rounded-[12px] border-[1.5px] border-dashed border-rule" />;
  if (!p.names.length)
    return (
      <p className={quiet} data-slot="next-empty">
        {ghost}
        Pick two or three. Your next step and what is open for you fill in here.
      </p>
    );
  if (p.loading)
    return (
      <p className={quiet} data-slot="next-empty">
        {ghost}
        Checking our log…
      </p>
    );
  if (!p.lead || !p.leadItem)
    return (
      <p className={quiet} data-slot="next-empty">
        {ghost}
        No open steps on incidents that name your services.
      </p>
    );
  const steps = p.lead.steps;
  const nextIndex = steps.findIndex((s) => !ticks.includes(s.id));
  const step = nextIndex >= 0 ? steps[nextIndex] : null;
  const leadItem = p.leadItem;
  return (
    <div data-slot="next-box">
      <p className="flex items-baseline justify-between gap-3 text-[0.8125rem] leading-[1.125rem] text-ink-3">
        <span>
          <span className="font-bold text-ink">Open for you: {p.open}</span> · next step
        </span>
        <span className="tabular">{step ? `${nextIndex + 1} of ${steps.length}` : `${steps.length} of ${steps.length}`}</span>
      </p>
      {step ? (
        <div key={step.id} className="next-step mt-2 flex items-start gap-3" data-slot="next-step">
          <CheckKey
            checked={false}
            label={`Done: ${step.title}`}
            onChange={async (on) => {
              const after = await set(step.id, on);
              p.onTick();
              if (steps.every((s) => after.includes(s.id))) p.onFinished(leadItem);
            }}
          />
          <div className="min-w-0">
            <p className="text-[1.1875rem] leading-[1.5rem] font-bold text-ink">{step.title}</p>
            <p className="mt-0.5 line-clamp-1 text-[0.8125rem] leading-[1.125rem] text-ink-3" data-slot="next-incident">
              {step.effort}
              {step.doneBy > 0 && ` · ${count(step.doneBy)} ${step.doneBy === 1 ? "person has" : "people have"} done this`}
              {" · "}
              <Link href={`/events/${leadItem.id}`} className="hover:text-ink hover:underline">
                {titleOf(leadItem).text}
              </Link>
            </p>
          </div>
        </div>
      ) : (
        <div className="next-step mt-2 flex items-center gap-3" data-slot="next-step">
          <CheckKey checked onChange={() => void set(steps.at(-1)!.id, false)} label="Every step is done. Untick the last one" />
          <p className="text-[1.0625rem] leading-6 font-bold text-ink">Every step is done.</p>
        </div>
      )}
      {error && (
        <p role="status" className="mt-2 text-[0.8125rem] leading-5 text-red-ink">
          {error}
        </p>
      )}
    </div>
  );
}
