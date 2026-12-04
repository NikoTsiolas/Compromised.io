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
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { ActContext, verbFor, type Act } from "@/components/experience/act";
import { FeedCard } from "@/components/experience/feed-card";
import { YouInstrument, type BoardRow, type WeekPlace } from "@/components/experience/instruments";
import { ServicesStrip } from "@/components/experience/services-strip";
import { openPicker, PICK_EVENT } from "@/components/experience/top-bar";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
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

const kindOf = (i: FeedItem) => i.eventTypeKey ?? "";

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
  const [adding, setAdding] = useState(false);
  const namesRef = useRef(0);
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

  useEffect(() => {
    namesRef.current = names.length;
  }, [names.length]);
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
  // a picture-less incident is led by its real logo: the catalog's when the API sent none
  const marked = (i: FeedItem): FeedItem => {
    if (i.logo) return i;
    const names = [...(i.products ?? []), i.organization, i.vendor, ...(i.victims ?? []).map((v) => v.name)].filter(Boolean) as string[];
    const hit = names.map((n) => catalog.find((c) => c.logo && same(c.name, n))).find(Boolean);
    return hit?.logo ? { ...i, logo: hit.logo } : i;
  };
  // "Also this week": three more with real pictures, about things ordinary people use first
  const also = alsoOf(pool, hero ? [hero.id] : [], handled, catalog);
  const shown = new Set([hero?.id, ...also.map((i) => i.id)].filter(Boolean) as string[]);
  const latest = feed.filter((i) => !shown.has(i.id)).slice(0, 20).map(marked);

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

  // the top bar's "Your services" opens the picker in a sheet
  useEffect(() => {
    const open = (e: Event) => {
      // handled here: the button's link to the picker's own page is not followed
      e.preventDefault();
      setPicking(true);
      // a reader with nothing chosen yet lands in the search and logos; the rest see their list
      setAdding((on) => on || namesRef.current === 0);
    };
    window.addEventListener(PICK_EVENT, open);
    // says Home now takes the top bar's button (the tests wait for it)
    document.documentElement.dataset.picker = "home";
    return () => {
      window.removeEventListener(PICK_EVENT, open);
      delete document.documentElement.dataset.picker;
    };
  }, []);
  const wrap = "mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-12 xl:px-14";

  return (
    <ActContext.Provider value={act}>
      <ServicesStrip board={board} catalog={catalog} first={!names.length} has={has} toggle={toggleService} onOpen={() => void openPicker()} />
      <div className="flex flex-col pb-16" data-slot="home">
        {hero && (
          <section aria-label="Featured" className={`${wrap} pt-7 lg:px-[31px] lg:pt-[86px]`}>
            <Featured item={hero} />
          </section>
        )}

        {also.length > 0 && (
          <section aria-labelledby="also-title" className={`${wrap} mt-12 lg:mt-16`} data-slot="also">
            <Heading id="also-title" title="Also this week" />
            <ul className="mt-6 grid gap-10 sm:grid-cols-3 sm:gap-[34px] lg:mt-10">
              {also.map((item) => (
                <li key={item.id}>
                  <Poster item={item} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {latest.length > 0 && (
          <section aria-labelledby="feed-title" className={`${wrap} mt-14 lg:mt-[92px]`}>
            <Heading id="feed-title" title="Latest" />
            <ol className="mt-2 flex flex-col lg:mt-0" data-slot="feed">
              {latest.map((item) => (
                <li key={item.id} className="border-b border-(--qz-rule) pt-7 pb-8 last:border-b-0 lg:py-12">
                  <FeedCard item={item} canRespond={Boolean(signedIn)} respond={respondUseful} />
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <Sheet
        open={picking}
        onOpenChange={(o) => {
          setPicking(o);
          if (!o) setAdding(false);
        }}
      >
        <SheetContent side="right" className="qz w-[min(560px,100vw)] gap-0 overflow-y-auto border-l border-(--qz-rule) bg-(--qz-bg) px-6 pt-10 pb-8">
          <SheetTitle className="sr-only">Your services</SheetTitle>
          <YouInstrument
            picking={adding || !names.length}
            board={board}
            loading={loading}
            catalog={catalog}
            has={has}
            toggle={toggleService}
            onPick={() => setAdding(true)}
            onDone={() => {
              setAdding(false);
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
        </SheetContent>
      </Sheet>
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

/** A section's title with "View all" at its right, as the concept draws them. */
function Heading({ id, title }: { id: string; title: string }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <h2 id={id} className="qz-head text-[26px] leading-[30px] font-semibold text-(--qz-ink) lg:text-[36px] lg:leading-[40px]">
        {title}
      </h2>
      <Link href="/everything" className="tap inline-flex items-center gap-1.5 pb-1 text-[14px] leading-5 font-semibold text-(--qz-ink) hover:underline" data-slot="see-everything">
        View all
        <ChevronRight aria-hidden className="size-3" strokeWidth={2.5} />
      </Link>
    </div>
  );
}

/** "Also this week": the three after the lead with real pictures, customers' own data first, then
 * the most widely used organisation, then the newest. */
function alsoOf(pool: FeedItem[], skip: string[], handled: string[], catalog: PickerName[]): FeedItem[] {
  const customers = (i: FeedItem) => (kindOf(i) === "breach" || i.category === "data_breach" ? 0 : 1);
  return pool
    .filter((i) => photoOf(i) && !skip.includes(i.id) && !handled.includes(i.id) && i.isIncident !== false)
    .sort((a, b) => customers(a) - customers(b) || reach(a, catalog) - reach(b, catalog) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, 3);
}
