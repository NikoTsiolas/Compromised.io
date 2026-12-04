"use client";
// Home in the prototype of 2026-12-03 (branch claude/home-experience; the owner has not picked
// it). Three boxes in a row, then one column of stories:
//   1. Your services: the reader's services as real logos, each with its verdict mark, and a
//      "Handled" stamp once every incident there that asks something of customers is marked done.
//      On a first visit the same box is the picker: tap logos and the other two boxes fill in.
//   2. Your next step: the one open step among the reader's services, ticked in place.
//   3. This week: the dot globe turning slowly (the site's only loop) and how many incidents are
//      new for the reader's services this week, or in the whole log before any are chosen.
// Then the stories: the reader's own first, an ending line for the visit, then the rest.
//
// Where things are kept: a signed-in reader's services, ticks and responses on their account; a
// signed-out reader's services and ticks in this browser (lib/watchlist.ts, the incident page's
// own step keys). "Done" on a story is kept in this browser (and sent as the "done" response when
// signed in). The incidents touching the services come from /api/for-you, which stores nothing.
// Nothing here tells a reader they are safe, exposed or compromised.
import { ArrowRight, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { CheckKey } from "@/components/bencho-pro/check-key";
import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { WeekGlobe } from "@/components/bencho-pro/week-globe";
import { RollingNumber } from "@/components/experience/rolling-number";
import { ShareSheet } from "@/components/experience/share-sheet";
import { plainOf, StoryCard } from "@/components/experience/story-card";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import type { PickerName } from "@/components/services/picker";
import type { ReactionKind, Reactions, VerdictLevel } from "@/lib/api";
import type { Service } from "@/lib/account";
import type { FeedItem, Logo } from "@/lib/feed";
import { count, VERDICT } from "@/lib/incident";
import { cn } from "@/lib/utils";
import { toggleWatch, useWatchlist, watch } from "@/lib/watchlist";
import type { LeadSteps } from "@/lib/your-home";

export type HomeSignedIn = {
  csrf: string;
  services: Service[];
  items: FeedItem[];
  lead: LeadSteps | null;
};

type Mine = { key: string; items: FeedItem[]; lead: LeadSteps | null };

const ORDER: Record<VerdictLevel, number> = { act_now: 0, worth_checking: 1, not_enough_known: 2, no_action: 3 };
const ASKS = (l: VerdictLevel | null | undefined) => l === "act_now" || l === "worth_checking";
const WEEK = 7 * 24 * 3600 * 1000;
const HANDLED_KEY = "compromised:handled:v1";
const noop = () => () => {};
const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;

// every box holds the picker's height from the first paint, so nothing below moves as it fills in
const box = "flex min-h-[320px] min-w-0 flex-col rounded-[18px] border border-rule bg-raised p-4 sm:p-5";
const boxTitle = "text-[0.9375rem] leading-5 font-bold text-ink";

/* ── this browser's own records ─────────────────────────────── */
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

export function HomeExperience({
  feed,
  signedIn,
  catalog,
  week,
  now,
}: {
  feed: FeedItem[];
  signedIn: HomeSignedIn | null;
  catalog: PickerName[];
  week: { total: number; places: { lat: number; lon: number }[] };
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
  const [handled, setHandled] = useState<string[]>([]);
  const [sharing, setSharing] = useState<FeedItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- this browser's records are read after hydration
  useEffect(() => setHandled(readList(HANDLED_KEY)), []);

  // The incidents touching the chosen services, fetched again (shortly after the last tap) whenever
  // the list changes: the other two boxes fill in live as logos are tapped.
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

  /* ── adding and removing a service ── */
  const toggleService = useCallback(
    async (entry: { name: string; key?: string | null }) => {
      if (!signedIn) return toggleWatch(entry.name);
      setError(null);
      const existing = accountServices.find((s) => same(s.name, entry.name));
      const response = await fetch("/api/services", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          existing ? { action: "remove", id: existing.id, csrf: signedIn.csrf } : { action: "add", ...(entry.key ? { key: entry.key } : { name: entry.name }), csrf: signedIn.csrf },
        ),
      }).catch(() => null);
      if (!response?.ok) return setError("That did not save. Please try again in a moment.");
      const answer = (await response.json()) as { services?: Service[] } & Partial<Service>;
      if (existing) setAccountServices(answer.services ?? accountServices.filter((s) => s.id !== existing.id));
      else if (answer.id) setAccountServices((list) => [...list, answer as Service]);
    },
    [signedIn, accountServices],
  );
  const has = (name: string) => names.some((n) => same(n, name));

  /* ── marking a story done ── */
  const respond = useCallback(
    async (item: FeedItem, kind: ReactionKind, on: boolean): Promise<Reactions | null> => {
      if (!signedIn) return null;
      const response = await fetch("/api/engage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: on ? "react" : "unreact", event: Number(item.id), kind, csrf: signedIn.csrf }),
      }).catch(() => null);
      if (!response?.ok) return null;
      return ((await response.json()) as { reactions: Reactions }).reactions;
    },
    [signedIn],
  );
  const setDone = useCallback(
    (item: FeedItem, done: boolean) => {
      setHandled((list) => {
        const next = done ? [...new Set([...list, item.id])] : list.filter((id) => id !== item.id);
        writeList(HANDLED_KEY, next);
        return next;
      });
      void respond(item, "done", done);
    },
    [respond],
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

  /* ── the feed ── */
  const since = now - WEEK;
  const mineThisWeek = items.filter((i) => Date.parse(i.publishedAt) >= since);
  const mineIds = new Set(items.map((i) => i.id));
  const rest = feed.filter((i) => !mineIds.has(i.id)).slice(0, names.length ? 10 : 14);
  const weekday = new Date(since).toLocaleDateString("en-GB", { weekday: "long" });

  // a first visit stays in the picker until the reader says Done, however many they tap
  const [firstVisit, setFirstVisit] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- known only once this browser's list is read
    if (ready && !signedIn && !kept.length) setFirstVisit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- decided once, when the list is first read
  }, [ready]);
  const lead = current?.lead ? { steps: current.lead, item: items.find((i) => i.id === current.lead!.id) ?? null } : null;
  const showPicker = picking || firstVisit || (ready && !names.length);

  return (
    <div className="flex flex-col gap-10">
      {/* phones: one swipeable row, the next box peeking in, so the first story is in the first screen */}
      <section
        aria-label="At a glance"
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] max-md:*:w-[84%] max-md:*:flex-none max-md:*:snap-start md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 xl:grid-cols-[1.3fr_1fr_1fr]"
        data-slot="widgets"
      >
        <ServicesBox
          picking={showPicker}
          ready={ready}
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
          signedIn={Boolean(signedIn)}
          error={error}
        />
        <NextStepBox
          names={names}
          loading={loading}
          lead={lead}
          signedIn={signedIn}
          onAllDone={(item) => setDone(item, true)}
          handled={handled}
        />
        <WeekBox names={names} loading={loading} mineThisWeek={mineThisWeek.length} week={week} />
      </section>

      <section aria-labelledby="stories-title" className="mx-auto flex w-full max-w-[720px] flex-col gap-5" data-slot="stories">
        {names.length > 0 ? (
          <>
            <h2 id="stories-title" className="text-[1.25rem] leading-7 font-bold tracking-[-0.015em] text-ink">
              For your services this week
            </h2>
            {loading ? (
              <p className="text-[0.9375rem] leading-6 text-ink-3">Checking our log for your services…</p>
            ) : (
              <ol className="flex flex-col gap-5">
                {mineThisWeek.map((item) => (
                  <li key={item.id}>
                    <StoryCard item={item} handled={handled.includes(item.id)} onDone={setDone} onShare={setSharing} canRespond={Boolean(signedIn)} respond={respond} />
                  </li>
                ))}
              </ol>
            )}
            {!loading && (
              <p className="flex items-center gap-3 py-2 text-[0.9375rem] leading-6 text-ink-2" data-slot="visit-end">
                <span aria-hidden className="h-px flex-1 bg-rule" />
                {mineThisWeek.length
                  ? `That's everything for your services since ${weekday}.`
                  : `Nothing new in our log for your services since ${weekday}.`}
                <span aria-hidden className="h-px flex-1 bg-rule" />
              </p>
            )}
            <h2 className="mt-4 text-[1.25rem] leading-7 font-bold tracking-[-0.015em] text-ink">Elsewhere in the log</h2>
          </>
        ) : (
          <h2 id="stories-title" className="text-[1.25rem] leading-7 font-bold tracking-[-0.015em] text-ink">
            Latest in the log
          </h2>
        )}
        <ol className="flex flex-col gap-5">
          {rest.map((item) => (
            <li key={item.id}>
              <StoryCard item={item} handled={handled.includes(item.id)} onDone={setDone} onShare={setSharing} canRespond={Boolean(signedIn)} respond={respond} />
            </li>
          ))}
        </ol>
        <Link href="/everything" className="inline-flex items-center gap-2 self-center rounded-full border border-rule px-5 py-2.5 text-[0.9375rem] leading-5 font-medium text-ink hover:border-ink-3" data-slot="see-everything">
          See everything in the log
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      </section>
      <ShareSheet item={sharing} onClose={() => setSharing(null)} />
    </div>
  );
}

/* ══ 1. Your services ═════════════════════════════════════════════ */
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

const SHOWN = 8;

function ServicesBox({
  picking,
  ready,
  board,
  loading,
  catalog,
  has,
  toggle,
  onPick,
  onDone,
  signedIn,
  error,
}: {
  picking: boolean;
  ready: boolean;
  board: BoardRow[];
  loading: boolean;
  catalog: PickerName[];
  has: (name: string) => boolean;
  toggle: (entry: { name: string; key?: string | null }) => void;
  onPick: () => void;
  onDone: () => void;
  signedIn: boolean;
  error: string | null;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const offered = useMemo(() => {
    if (q) return catalog.filter((c) => c.name.toLowerCase().includes(q) || c.aliases.some((a) => a.toLowerCase().includes(q))).slice(0, SHOWN);
    // before a search, the everyday brands the page puts first, each with its real logo
    return catalog.filter((c) => c.logo).slice(0, SHOWN);
  }, [catalog, q]);
  const known = q && catalog.some((c) => c.name.toLowerCase() === q || c.aliases.some((a) => a.toLowerCase() === q));
  const asking = board.filter((r) => r.level === "act_now" || r.level === "worth_checking").length;

  if (!ready) return <section aria-label="Your services" className={box} data-slot="services-box" />;

  if (picking)
    return (
      <section aria-labelledby="services-title" className={box} data-slot="services-box" data-mode="picker">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="services-title" className={boxTitle}>
            What do you use?
          </h2>
          {board.length > 0 && (
            <button type="button" onClick={onDone} className="text-[0.8125rem] leading-5 font-medium text-ink underline decoration-rule underline-offset-4 hover:decoration-ink" data-slot="picker-done">
              Done, {board.length} chosen
            </button>
          )}
        </div>
        <p className="mt-1 text-[0.8125rem] leading-[1.125rem] text-ink-3">
          Tap the ones you use. {signedIn ? "Kept on your account." : "Kept in this browser, no account needed."}
        </p>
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
                if (signedIn) toggle({ name: query.trim() });
                else watch(query.trim());
                setQuery("");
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
        <ul className="mt-3 grid grid-cols-4 gap-1" aria-label="Companies and apps">
          {offered.map((c) => {
            const on = has(c.name);
            const row = board.find((r) => same(r.name, c.name));
            return (
              <li key={c.key}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle({ name: c.name, key: c.catalogKey })}
                  className={cn(
                    "relative flex w-full min-w-0 flex-col items-center gap-1.5 rounded-[12px] border px-1 py-2.5 transition-colors duration-(--motion-fast)",
                    on ? "border-ink" : "border-transparent hover:bg-[color-mix(in_srgb,var(--c-ink)_5%,transparent)]",
                  )}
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
          <button
            type="button"
            onClick={() => {
              if (signedIn) toggle({ name: query.trim() });
              else watch(query.trim());
              setQuery("");
            }}
            className="mt-2 inline-flex items-center gap-1.5 self-start text-[0.8125rem] leading-5 font-medium text-ink underline decoration-rule underline-offset-4"
            data-slot="add-typed"
          >
            <Plus aria-hidden className="size-3.5" />
            Add &ldquo;{query.trim()}&rdquo;
          </button>
        )}
        <p role="status" className="mt-2 text-[0.8125rem] leading-5 text-red-ink empty:hidden">
          {error ?? ""}
        </p>
      </section>
    );

  return (
    <section aria-labelledby="services-title" className={box} data-slot="services-box" data-mode="board">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="services-title" className={boxTitle}>
          Your services
        </h2>
        <button type="button" onClick={onPick} className="text-[0.8125rem] leading-5 text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
          Change
        </button>
      </div>
      <p className="mt-1 text-[0.8125rem] leading-[1.125rem] text-ink-3" aria-live="polite" data-slot="services-summary">
        {loading
          ? "Checking our log…"
          : asking === 0
            ? "Nothing in our log asks anything of their customers right now."
            : `${asking} of ${board.length} ${asking === 1 ? "has an incident that asks" : "have incidents that ask"} something of customers.`}
      </p>
      <ul className="mt-3 grid grid-cols-4 gap-1" aria-label="Your services">
        {board.slice(0, SHOWN).map((row) => (
          <li key={row.name}>
            <ServiceTile row={row} />
          </li>
        ))}
      </ul>
      {board.length > SHOWN && (
        <Link href="/my-services" className="mt-2 self-start text-[0.8125rem] leading-5 text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
          All {board.length} services
        </Link>
      )}
    </section>
  );
}

/* ══ 2. Your next step ════════════════════════════════════════════ */
function NextStepBox({
  names,
  loading,
  lead,
  signedIn,
  onAllDone,
  handled,
}: {
  names: string[];
  loading: boolean;
  lead: { steps: LeadSteps; item: FeedItem | null } | null;
  signedIn: HomeSignedIn | null;
  onAllDone: (item: FeedItem) => void;
  handled: string[];
}) {
  const id = lead?.steps.id ?? null;
  const [done, setDone] = useState<{ id: string | null; list: string[] }>({ id: null, list: [] });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the ticks are this browser's, or the account's as sent
    setDone({ id, list: signedIn ? (lead?.steps.done ?? []) : readList(`compromised:steps:${id}`) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once per incident
  }, [id]);
  const ticks = done.id === id ? done.list : [];

  const tick = async (step: string, on: boolean) => {
    if (!id || !lead) return;
    const next = on ? [...new Set([...ticks, step])] : ticks.filter((s) => s !== step);
    setDone({ id, list: next });
    setError(null);
    if (signedIn) {
      const response = await fetch("/api/engage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: on ? "tick" : "untick", event: Number(id), step, csrf: signedIn.csrf }),
      }).catch(() => null);
      if (!response?.ok) {
        setDone({ id, list: ticks });
        return setError("That did not save. Please try again in a moment.");
      }
    } else writeList(`compromised:steps:${id}`, next);
    if (lead.item && lead.steps.steps.every((s) => next.includes(s.id)) && !handled.includes(lead.item.id)) onAllDone(lead.item);
  };

  const heading = (
    <h2 id="next-title" className={boxTitle}>
      Your next step
    </h2>
  );
  if (!names.length || loading || !lead || !lead.item)
    return (
      <section aria-labelledby="next-title" className={box} data-slot="next-box">
        {heading}
        <div className="mt-auto flex items-start gap-3 pt-5" data-slot="next-empty">
          <span aria-hidden className="size-10 flex-none rounded-[12px] border-[1.5px] border-dashed border-rule" />
          <p className="text-[0.9375rem] leading-[1.375rem] text-ink-2">
            {!names.length
              ? "Pick what you use. The one thing worth doing next shows here."
              : loading
                ? "Checking our log…"
                : "Nothing in our log asks anything of your services' customers right now."}
          </p>
        </div>
      </section>
    );

  const steps = lead.steps.steps;
  const nextIndex = steps.findIndex((s) => !ticks.includes(s.id));
  const step = nextIndex >= 0 ? steps[nextIndex] : null;
  return (
    <section aria-labelledby="next-title" className={box} data-slot="next-box">
      <div className="flex items-baseline justify-between gap-3">
        {heading}
        <span className="text-[0.8125rem] leading-5 text-ink-3 tabular">
          {step ? `${nextIndex + 1} of ${steps.length}` : `${steps.length} of ${steps.length}`}
        </span>
      </div>
      <Link href={`/events/${lead.item.id}`} className="mt-1 line-clamp-2 text-[0.8125rem] leading-[1.125rem] text-ink-3 hover:text-ink hover:underline" data-slot="next-incident">
        {plainOf(lead.item)?.text ?? lead.item.headline}
      </Link>
      {step ? (
        <div key={step.id} className="next-step mt-auto flex items-start gap-3 pt-5" data-slot="next-step">
          <CheckKey checked={false} onChange={(on) => tick(step.id, on)} label={`Done: ${step.title}`} />
          <div className="min-w-0">
            <p className="text-[1.0625rem] leading-6 font-bold text-ink">{step.title}</p>
            <p className="mt-0.5 text-[0.8125rem] leading-[1.125rem] text-ink-3">
              {step.effort}
              {step.doneBy > 0 && ` · ${count(step.doneBy)} ${step.doneBy === 1 ? "person has" : "people have"} done this`}
            </p>
          </div>
        </div>
      ) : (
        <div className="next-step mt-auto flex items-start gap-3 pt-5" data-slot="next-step">
          <CheckKey checked onChange={() => tick(steps.at(-1)!.id, false)} label="Every step is done. Untick the last one" />
          <p className="text-[1.0625rem] leading-6 font-bold text-ink">Every step is done.</p>
        </div>
      )}
      <p role="status" className="mt-2 text-[0.8125rem] leading-5 text-red-ink empty:hidden">
        {error ?? ""}
      </p>
    </section>
  );
}

/* ══ 3. This week ═════════════════════════════════════════════════ */
function WeekBox({ names, loading, mineThisWeek, week }: { names: string[]; loading: boolean; mineThisWeek: number; week: { total: number; places: { lat: number; lon: number }[] } }) {
  const forMine = names.length > 0;
  const n = forMine ? (loading ? 0 : mineThisWeek) : week.total;
  return (
    <section aria-labelledby="week-title" className={cn(box, "relative overflow-hidden md:col-span-2 xl:col-span-1")} data-slot="week-box">
      <h2 id="week-title" className={boxTitle}>
        This week
      </h2>
      <div className="mt-2 flex flex-1 items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[2.75rem] leading-none font-bold tracking-[-0.03em] text-ink" data-slot="week-count">
            <RollingNumber value={n} />
          </p>
          <p className="mt-2 text-[0.875rem] leading-5 text-ink-2">
            {forMine ? (loading ? "Checking…" : "new for your services") : "new in the log"}
          </p>
        </div>
        <div style={{ ["--glb-mark" as string]: "var(--c-evidence, #3456a3)" }} className="flex-none">
          <WeekGlobe size={132} places={week.places} label={`A turning globe with a mark for each place where this week's ${week.places.length} placed organisations are based`} />
        </div>
      </div>
      {week.places.length > 0 && <p className="mt-2 text-[0.75rem] leading-4 text-ink-3">Dots mark where they are based.</p>}
    </section>
  );
}
