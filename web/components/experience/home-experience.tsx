"use client";
// Home, rebuilt as a screening room (2026-12-03; branch claude/home-rebuild, not yet picked by
// the owner). His words: "the feel needs to feel modern … like the user is in an experience",
// "the header should have widgets. i like the globe thing … the middle one should be about the
// user", "each post should be actionable", "cool animations on each post and really slick
// design", and the single-column feed below "with the side bar on the left and the content moved
// a bit to the right". References for the vibe, not the look: the "Open" app home, a streaming
// home's rows of posters, komoot's feed card.
//
//   Instruments: the globe · the reader's own area (the picker on a first visit) · this week's count.
//   Featured:    one incident with a real picture, told large, with one button.
//   Rows:        sideways rows of posters by what happened; only incidents with real pictures.
//   Fix board:   picture-less incidents asking for an update, as a board that clears.
//   Feed:        the rest, one column, settling right of centre as it scrolls in.
//
// Kept from the prototype: a signed-in reader's services, ticks and responses on their account; a
// signed-out reader's in this browser. "Done" and "Got it" are kept in this browser. The
// incidents touching the services come from /api/for-you, which stores nothing. Never says a
// reader is safe or hit. Every incident appears once on the page.
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { ActContext, verbFor, type Act } from "@/components/experience/act";
import { FeedCard, FeedRow } from "@/components/experience/feed-card";
import { FixBoard } from "@/components/experience/fix-board";
import { SectionHead } from "@/components/experience/section-head";
import { CountInstrument, GlobeInstrument, YouInstrument, type BoardRow, type WeekPlace } from "@/components/experience/instruments";
import { ShareSheet } from "@/components/experience/share-sheet";
import { readTicks, StepsSheet } from "@/components/experience/steps-sheet";
import { Featured, Poster } from "@/components/experience/tile";
import type { PickerName } from "@/components/services/picker";
import type { VerdictLevel } from "@/lib/api";
import type { Service } from "@/lib/account";
import type { FeedItem, Logo } from "@/lib/feed";
import { photoOf } from "@/lib/post";
import { toggleWatch, useWatchlist } from "@/lib/watchlist";
import type { LeadSteps } from "@/lib/your-home";

export type { WeekPlace };

export type HomeSignedIn = {
  csrf: string;
  services: Service[];
  items: FeedItem[];
  lead: LeadSteps | null;
  /** Incidents the reader started and has not finished, newest first. */
  started: string[];
};

type Mine = { key: string; items: FeedItem[]; lead: LeadSteps | null };

const ORDER: Record<VerdictLevel, number> = { act_now: 0, worth_checking: 1, not_enough_known: 2, no_action: 3 };
const ASKS = (l: VerdictLevel | null | undefined) => l === "act_now" || l === "worth_checking";
const WEEK = 7 * 24 * 3600 * 1000;
const HANDLED_KEY = "compromised:handled:v1";
const noop = () => () => {};
const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;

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

/** Where an organisation or product stands in the catalog, which lists what most people use
 * first; 9999 when it is not there. */
function reach(item: FeedItem, catalog: PickerName[]) {
  const names = [item.organization, item.vendor, ...(item.victims ?? []).map((v) => v.name), ...(item.products ?? [])].filter(Boolean) as string[];
  return Math.min(...names.map((n) => catalog.findIndex((c) => same(c.name, n))).filter((x) => x >= 0), 9999);
}

/** The log's featured incident for a reader with no services of their own: the most pressing
 * verdict that has a real picture, about the most widely used organisation, newest first. None
 * when no such incident has a picture (the rows lead instead). */
function featured(feed: FeedItem[], handled: string[], catalog: PickerName[]): FeedItem | undefined {
  const open = feed.filter((i) => i.verdict && !handled.includes(i.id) && i.verdict.level !== "not_enough_known");
  // an incident where customers' own data got out comes before a flaw in a developer's tool or a
  // government system (the lead, 2026-12-03: on a first visit, feature widely used consumer
  // services, not developer or enterprise items)
  const customers = (i: FeedItem) => (kindOf(i) === "breach" || i.category === "data_breach" ? 0 : 1);
  const order = (a: FeedItem, b: FeedItem) =>
    ORDER[a.verdict!.level] - ORDER[b.verdict!.level] ||
    customers(a) - customers(b) ||
    reach(a, catalog) - reach(b, catalog) ||
    Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  return [...open.filter((i) => photoOf(i))].sort(order)[0];
}

/** Tiles per row: enough to browse sideways; the rest goes on in the column below. */
const ROW_MAX = 8;
/** The fewest posters worth a sideways row; a shorter one goes on in the column below instead. */
const ROW_MIN = 3;

const kindOf = (i: FeedItem) => i.eventTypeKey ?? "";
const THEMES: { id: string; title: string; line: string; href: string; test: (i: FeedItem) => boolean }[] = [
  { id: "breaches", title: "Customer data got out", line: "Names, emails, passwords or records reached someone who should not have them.", href: "/t/breaches", test: (i) => kindOf(i) === "breach" || i.category === "data_breach" },
  { id: "offline", title: "Knocked offline", line: "Attacks that stopped an organisation's own systems or services.", href: "/t/ransomware", test: (i) => kindOf(i) === "attack" || i.category === "ransomware" },
  { id: "poisoned", title: "Poisoned software", line: "Downloads and add-ons that were changed to carry something harmful.", href: "/everything", test: (i) => kindOf(i) === "supply_chain" || i.category === "malware" || i.category === "supply_chain" },
  { id: "flaws", title: "Flaws in things people use", line: "Weak spots found in apps and systems, and what the makers say to do.", href: "/t/being-exploited", test: (i) => ["vulnerability", "exploitation", "patch_release"].includes(kindOf(i)) },
];

/** The sideways rows, in order. Posters only: an incident with no real picture is never a row
 * tile. An incident shows in the first row it fits and nowhere else, and a row with fewer than
 * three is not drawn (its incidents stay for the column below). */
export function rowsOf(input: { mine: FeedItem[]; pool: FeedItem[]; skip: string[] }) {
  const seen = new Set(input.skip);
  const rows: { id: string; title: string; line: string; href: string; items: FeedItem[] }[] = [];
  const take = (list: FeedItem[]) => list.filter((i) => !seen.has(i.id) && photoOf(i)).slice(0, ROW_MAX);
  const mine = take(input.mine);
  if (mine.length) {
    mine.forEach((i) => seen.add(i.id));
    rows.push({ id: "mine", title: "For your services", line: "Incidents that name something you use.", href: "/my-services", items: mine });
  }
  for (const { test, ...row } of THEMES) {
    const items = take(input.pool.filter(test));
    if (items.length < ROW_MIN) continue;
    items.forEach((i) => seen.add(i.id));
    rows.push({ ...row, items });
  }
  return rows;
}

/** The fix board: picture-less incidents that ask customers for an update or a check, the most
 * widely used software first. */
function fixesOf(pool: FeedItem[], skip: Set<string>, catalog: PickerName[]) {
  return pool
    .filter((i) => !skip.has(i.id) && !photoOf(i) && ASKS(i.verdict?.level))
    .filter((i) => ["vulnerability", "exploitation", "patch_release"].includes(kindOf(i)) || /^update\b/i.test(i.firstStep ?? "") || i.tabs?.includes("update-now"))
    .sort((a, b) => reach(a, catalog) - reach(b, catalog) || ORDER[a.verdict!.level] - ORDER[b.verdict!.level] || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .filter((i, n, all) => all.findIndex((j) => (j.logo?.title ?? j.organization) === (i.logo?.title ?? i.organization)) === n)
    .slice(0, 5);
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
  const board: BoardRow[] = useMemo(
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

  // every incident the page may show, each once: the log first, then the themes' own lists
  const pool = useMemo(() => {
    const byId = new Map<string, FeedItem>();
    for (const i of [...feed, ...Object.values(tabs).flat()]) if (!byId.has(i.id)) byId.set(i.id, i);
    return [...byId.values()];
  }, [feed, tabs]);

  // the featured incident: the reader's own most pressing open one with a picture, else the log's
  const hero = (names.length ? pickLead(items.filter((i) => photoOf(i)), handled) : undefined) ?? featured(feed, handled, catalog);
  const heroNote = hero ? (hero.because?.[0] ? `Most important for you · you use ${hero.because[0].name}` : hero.verdict && ASKS(hero.verdict.level) ? "Asks something of its customers" : "Featured") : "";
  const rows = rowsOf({ mine: items, pool, skip: hero ? [hero.id] : [] });
  const inRows = new Set([hero?.id, ...rows.flatMap((r) => r.items.map((i) => i.id))].filter(Boolean) as string[]);
  // a picture-less incident is led by its real logo: the catalog's when the API sent none
  const marked = (i: FeedItem): FeedItem => {
    if (i.logo) return i;
    const names = [...(i.products ?? []), i.organization, i.vendor, ...(i.victims ?? []).map((v) => v.name)].filter(Boolean) as string[];
    const hit = names.map((n) => catalog.find((c) => c.logo && same(c.name, n))).find(Boolean);
    return hit?.logo ? { ...i, logo: hit.logo } : i;
  };
  const fixes = fixesOf([...items, ...pool], inRows, catalog).map(marked);
  const shown = new Set([...inRows, ...fixes.map((i) => i.id)]);
  const stream = feed.filter((i) => !shown.has(i.id)).slice(0, 20);

  /* ── incidents with some steps ticked and some left ── */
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

  // the log's own day, in UTC like its timestamps (the page's clock is read once per request)
  const dateline = `${new Date(now).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}, UTC`;

  return (
    <ActContext.Provider value={act}>
      <div className="flex flex-col gap-14 pb-8 sm:gap-20" data-slot="home">
        {/* the dateline under the masthead: a rule that draws once, the date and the week in data */}
        <div className="-mb-6 sm:-mb-10">
          <hr className="rule-draw border-rule" />
          <p className="data flex justify-between gap-4 py-2.5 text-[0.75rem] text-ink-2" data-slot="dateline">
            <span>{dateline}</span>
            <span>
              {week.total} logged this week{names.length > 0 && !loading ? ` · ${mineThisWeek} name what you use` : ""}
            </span>
          </p>
          <hr className="border-rule" />
        </div>

        {/* the instruments: three columns divided by hairlines, no boxes */}
        <section aria-label="At a glance" className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,6fr)_minmax(0,2.5fr)] lg:gap-0" data-slot="widgets">
          <div className="col-span-2 lg:order-2 lg:col-span-1 lg:border-x lg:border-rule lg:px-10">
            <YouInstrument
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
              started={started.filter((id) => !handled.includes(id))}
              onContinue={setSheet}
            />
          </div>
          <div className="lg:order-1 lg:pr-10">
            <GlobeInstrument places={week.places} />
          </div>
          <div className="lg:order-3 lg:pl-10">
            <CountInstrument total={week.total} mine={names.length ? (loading ? null : mineThisWeek) : null} />
          </div>
        </section>

        {hero && (
          <section aria-label="Featured" className="border-t border-rule pt-8 sm:pt-10">
            <Featured item={hero} note={heroNote} />
          </section>
        )}

        {rows.map((row) => (
          <Row key={row.id} id={row.id} title={row.title} line={row.line} href={row.href} count={row.items.length}>
            {row.items.map((item) => (
              <li key={item.id} className="w-[76vw] max-w-[300px] flex-none snap-start border-rule sm:w-[280px] sm:border-r sm:pr-6 sm:last:border-r-0">
                <Poster item={item} />
              </li>
            ))}
          </Row>
        ))}

        {fixes.length > 0 && <FixBoard items={fixes} />}

        {stream.length > 0 && (
          <section aria-labelledby="feed-title">
            <SectionHead
              id="feed-title"
              title="The latest"
              line="The rest of the log, newest first, each with the thing to do about it."
              count={`${stream.length} incidents`}
              aside={
                <Link href="/everything" className="inline-flex h-10 items-center gap-1.5 text-[0.875rem] font-semibold text-ink underline decoration-rule underline-offset-4 hover:decoration-ink" data-slot="see-everything">
                  The whole log
                  <ArrowRight aria-hidden className="size-4" />
                </Link>
              }
            />
            <ol className="reading mx-auto flex w-full max-w-[1000px] flex-col" data-slot="feed">
              {stream.map((item) => (
                <li key={item.id} className="border-b border-rule py-9 last:border-b-0">
                  {photoOf(item) ? <FeedCard item={item} canRespond={Boolean(signedIn)} respond={respondUseful} /> : <FeedRow item={marked(item)} canRespond={Boolean(signedIn)} respond={respondUseful} />}
                </li>
              ))}
            </ol>
          </section>
        )}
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

/* ══ A sideways row of cards, under a ruled head ═════════════════════ */
function Row({ id, title, line, href, count: n, children }: { id: string; title: string; line: string; href: string; count: number; children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const still = useReducedMotion();
  const page = (dir: 1 | -1) => list.current?.scrollBy({ left: dir * list.current.clientWidth * 0.8, behavior: still ? "auto" : "smooth" });
  const arrow = "grid size-10 place-items-center rounded-[2px] border border-rule text-ink hover:border-ink";
  const spring = still ? { duration: 0 } : ({ type: "spring", stiffness: 520, damping: 24 } as const);
  return (
    <section aria-labelledby={`row-${id}`} className="row" data-slot="row" data-row={id}>
      <SectionHead
        id={`row-${id}`}
        title={title}
        line={line}
        count={`${n} ${n === 1 ? "incident" : "incidents"}`}
        aside={
          <>
            <div className="row-arrows flex items-center gap-1.5 max-sm:hidden">
              <motion.button type="button" whileTap={{ scale: 0.88 }} transition={spring} onClick={() => page(-1)} aria-label={`Back in ${title}`} className={arrow}>
                <ArrowLeft aria-hidden className="size-4" strokeWidth={2} />
              </motion.button>
              <motion.button type="button" whileTap={{ scale: 0.88 }} transition={spring} onClick={() => page(1)} aria-label={`More in ${title}`} className={arrow}>
                <ArrowRight aria-hidden className="size-4" strokeWidth={2} />
              </motion.button>
            </div>
            <Link href={href} className="ml-1 inline-flex h-10 items-center text-[0.875rem] font-semibold text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
              See all
            </Link>
          </>
        }
      />
      <ul ref={list} className="strip strip-in mt-8 flex snap-x snap-mandatory gap-6 overflow-x-auto pb-2" aria-label={title}>
        {children}
      </ul>
    </section>
  );
}
