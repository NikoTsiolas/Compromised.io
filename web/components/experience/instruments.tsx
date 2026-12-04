"use client";
// The top of Home: three instruments of different sizes and shapes, set straight on the ground
// with no box round any of them (the home rebuild, 2026-12-03; the owner: "the header should have
// widgets. i like the globe thing … the middle one should be about the user").
//   - the globe, large and turning slowly: where this week's organisations are based (the one
//     loop on the page);
//   - the reader's own area in the middle: on a first visit the picker ("What do you use?") with
//     real logos to tap; after that their services as logos with a verdict mark, and the one open
//     step, ticked in place;
//   - one count, set large: incidents logged this week, and where, most first.
// Never says a reader is safe or hit: verdicts are about customers in general.
import { ArrowRight, Check, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { CheckKey } from "@/components/bencho-pro/check-key";
import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { WeekGlobe } from "@/components/bencho-pro/week-globe";
import { RollingNumber } from "@/components/experience/rolling-number";
import { useIncidentSteps, useTicks } from "@/components/experience/steps-sheet";
import { aboutOf, titleOf } from "@/components/experience/tile";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import type { PickerName } from "@/components/services/picker";
import type { Service } from "@/lib/account";
import type { VerdictLevel } from "@/lib/api";
import type { FeedItem, Logo } from "@/lib/feed";
import { count, VERDICT } from "@/lib/incident";
import { cn } from "@/lib/utils";
import { watch } from "@/lib/watchlist";
import type { LeadSteps } from "@/lib/your-home";

export type WeekPlace = { lat: number; lon: number; name: string; count: number };
export type BoardRow = { name: string; level: VerdictLevel | null; logo: Logo | null; href: string | null; handled: boolean };

const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;

/* ══ The week, in their "Support …" strip: a small icon, one sentence, a link ═══ */
export function WeekStrip({ total, places, mine }: { total: number; places: WeekPlace[]; mine: number | null }) {
  const label = `A turning globe marking where this week's ${places.length} placed organisations are based`;
  return (
    <section aria-labelledby="week-title" className="flex items-center justify-center gap-4 border-y border-(--qz-rule) px-6 py-4" data-slot="week-box">
      <span style={{ ["--glb-mark" as string]: "var(--qz-act)" }} className="flex-none text-(--qz-ink)">
        <WeekGlobe size={48} places={places} label={label} />
      </span>
      <p className="text-[13px] leading-5 text-(--qz-ink)">
        <span id="week-title" className="sr-only">
          This week
        </span>
        <span data-slot="week-count">
          <RollingNumber value={total} />
        </span>{" "}
        new {total === 1 ? "incident" : "incidents"} logged this week
        {mine !== null && mine > 0 && (
          <span data-slot="week-mine">
            , {mine} naming something you use
          </span>
        )}
        .{" "}
        <Link href="/trends" className="underline underline-offset-2">
          See where they were based »
        </Link>
      </p>
    </section>
  );
}

/** The large globe, in the band's illustration place. */
export function GlobeInstrument({ places }: { places: WeekPlace[] }) {
  const label = `A turning globe marking where this week's ${places.length} placed organisations are based`;
  return (
    <div className="flex min-w-0 flex-col items-center gap-3" data-slot="globe-box">
      <div style={{ ["--glb-mark" as string]: "var(--qz-act)" }} className="text-(--qz-ink)">
        <span className="sm:hidden">
          <WeekGlobe size={160} places={places} label={label} />
        </span>
        <span className="max-sm:hidden">
          <WeekGlobe size={340} places={places} label={label} />
        </span>
      </div>
      <p className="text-center text-[15px] leading-5 text-(--qz-text) italic">Where this week&rsquo;s incidents were based</p>
    </div>
  );
}

/** Kept for parts that import it: the week, set as the strip. */
export function CountInstrument({ total, mine, places = [] }: { total: number; places?: WeekPlace[]; mine: number | null }) {
  return <WeekStrip total={total} places={places} mine={mine} />;
}

/* ══ The reader's own area ═════════════════════════════════════════ */
function VerdictMark({ level }: { level: VerdictLevel | null }) {
  if (!level) return null;
  const v = VERDICT[level];
  const Icon = v.icon;
  const unknown = level === "not_enough_known";
  return (
    <span
      className={cn("verdict absolute -top-1 -right-1 grid size-[18px] place-items-center rounded-full ring-2 ring-(--c-bg)", unknown ? "border border-dashed border-ink-3 bg-background text-(--qz-text)" : "verdict-mark text-background")}
      data-level={level}
      title={v.label}
    >
      <Icon aria-hidden className="size-[11px]" strokeWidth={2.75} />
    </span>
  );
}

const SHOWN = 8;

type YouProps = {
  picking: boolean;
  board: BoardRow[];
  loading: boolean;
  catalog: PickerName[];
  has: (name: string) => boolean;
  toggle: (entry: { name: string; key?: string | null }) => void;
  onPick: () => void;
  onDone: () => void;
  signedIn: { csrf: string; services: Service[] } | null;
  error: string | null;
  open: number;
  lead: LeadSteps | null;
  leadItem: FeedItem | null;
  onFinished: (item: FeedItem) => void;
  onTick: () => void;
  names: string[];
  started: string[];
  onContinue: (id: string) => void;
};

export function YouInstrument(p: YouProps) {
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

  return (
    <section aria-labelledby="you-title" className="flex min-w-0 flex-col" data-slot="you-box" data-mode={p.picking ? "picker" : "board"}>
      {p.picking ? (
        <>
          <div className="flex items-end justify-between gap-4">
            <h2 id="you-title" className="qz-head font-semibold text-[28px] leading-[32px] text-(--qz-ink) lg:text-[36px] lg:leading-[40px]">
              What do you use?
            </h2>
            {p.board.length > 0 && (
              <button type="button" onClick={p.onDone} className="inline-flex items-center gap-2 rounded-[6px] bg-(--qz-ink) px-4 text-[14px] font-semibold text-(--qz-bg) flex-none" data-slot="picker-done">
                Done · <span className="tabular">{p.board.length}</span>
              </button>
            )}
          </div>
          <p className="mt-3 text-[19px] leading-[26px] text-(--qz-text) lg:text-[21px] lg:leading-[28px]">
            Tap the apps, shops and banks you use. {p.signedIn ? "Kept on your account." : "Kept in this browser, no account needed."}
          </p>
          <label className="mt-5 flex h-11 items-center gap-2.5 border-b border-(--qz-rule) bg-transparent focus-within:border-(--qz-ink)">
            <Search aria-hidden className="size-[18px] flex-none text-(--qz-text)" strokeWidth={1.75} />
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
              className="min-w-0 flex-1 bg-transparent text-[14px] text-(--qz-ink) outline-none placeholder:text-(--qz-text)"
            />
            {q && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear the search" className="grid size-8 place-items-center rounded-full text-(--qz-text) hover:text-ink">
                <X aria-hidden className="size-4" />
              </button>
            )}
          </label>
          <ul className="mt-4 grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-8" aria-label="Companies and apps">
            {offered.map((c) => {
              const on = p.has(c.name);
              const row = p.board.find((r) => same(r.name, c.name));
              return (
                <li key={c.key}>
                  <button type="button" aria-pressed={on} onClick={() => p.toggle({ name: c.name, key: c.catalogKey })} className="group flex w-full min-w-0 flex-col items-center gap-2 rounded-[10px] py-1 active:scale-[0.95]" data-slot="pick">
                    <span className="relative transition-[translate] duration-300 ease-(--ease-out) group-hover:-translate-y-1">
                      <CompanyAvatar noLetter organization={c.name} logo={c.logo} size="lg" />
                      {on && <span aria-hidden className="pick-ring absolute -inset-[5px] rounded-full border-2 border-(--qz-ink)" />}
                      {on && (row?.level ? <VerdictMark level={row.level} /> : <span aria-hidden className="absolute -top-1 -right-1 grid size-[18px] place-items-center rounded-full bg-(--qz-ink) text-(--qz-bg) ring-2 ring-(--qz-bg)"><Check className="size-[11px]" strokeWidth={3} /></span>)}
                    </span>
                    <span className={cn("line-clamp-1 w-full text-center text-[12px] leading-4", on ? "text-(--qz-ink) underline" : "text-(--qz-text)")}>{c.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {q && !known && (
            <button type="button" onClick={add} className="mt-3 inline-flex items-center gap-1.5 self-start text-[12px] leading-5 font-medium text-ink underline decoration-(--qz-rule) underline-offset-4" data-slot="add-typed">
              <Plus aria-hidden className="size-3.5" />
              Add &ldquo;{query.trim()}&rdquo;
            </button>
          )}
        </>
      ) : (
        <>
          <div className="flex items-end justify-between gap-4">
            <h2 id="you-title" className="qz-head font-semibold text-[28px] leading-[32px] text-(--qz-ink) lg:text-[36px] lg:leading-[40px]" data-slot="greeting">
              Your services
            </h2>
            <button type="button" onClick={p.onPick} className="text-[12px] leading-5 text-(--qz-ink) underline underline-offset-2">
              Change
            </button>
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-3 gap-y-3" aria-label="Your services">
            {p.board.slice(0, SHOWN).map((row) => (
              <li key={row.name}>
                <ServiceMark row={row} />
              </li>
            ))}
            {p.board.length > SHOWN && (
              <li className="self-center">
                <Link href="/my-services" className="text-[0.8125rem] leading-5 text-(--qz-text) underline decoration-(--qz-rule) underline-offset-4 hover:text-ink">
                  All {p.board.length}
                </Link>
              </li>
            )}
          </ul>
        </>
      )}
      <div className="mt-6 border-t border-(--qz-rule)/30 pt-5" data-slot="you-next">
        <NextStep {...p} />
        <ContinueLine started={p.started.filter((id) => id !== p.lead?.id)} signedIn={p.signedIn} onOpen={p.onContinue} />
      </div>
      <p role="status" className="mt-2 text-[0.8125rem] leading-5 text-red-ink empty:hidden">
        {p.error ?? ""}
      </p>
    </section>
  );
}

function ServiceMark({ row }: { row: BoardRow }) {
  const label = `${row.name}: ${row.level ? VERDICT[row.level].label : "no reports in our log"}${row.handled ? ", handled" : ""}`;
  const inner = (
    <>
      <span className="relative">
        <CompanyAvatar noLetter organization={row.name} logo={row.logo} size="lg" />
        <VerdictMark level={row.level} />
      </span>
      <span className="line-clamp-1 w-20 text-center text-[12px] leading-4 text-(--qz-ink)">{row.name}</span>
      <span className="text-(--qz-meta) line-clamp-1 w-20 text-center text-[11px]" data-slot="service-verdict">
        {row.level ? VERDICT[row.level].label : "Nothing logged"}
      </span>
      {row.handled && <HandledStamp />}
    </>
  );
  const cls = "hst-tile relative flex min-w-0 flex-col items-center gap-2";
  return row.href ? (
    <Link href={row.href} aria-label={label} className={cn(cls, "transition-[translate] duration-300 hover:-translate-y-1")} data-slot="service" data-level={row.level ?? "none"} data-handled={row.handled || undefined}>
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
  const quiet = "text-[17px] leading-6 text-(--qz-text)";
  if (!p.names.length)
    return (
      <p className={quiet} data-slot="next-empty">
        Pick two or three. Your next step and what is open for you fill in here.
      </p>
    );
  if (p.loading)
    return (
      <p className={quiet} data-slot="next-empty">
        Checking our log…
      </p>
    );
  if (!p.lead || !p.leadItem)
    return (
      <p className={quiet} data-slot="next-empty">
        No open steps on incidents that name your services.
      </p>
    );
  const steps = p.lead.steps;
  const nextIndex = steps.findIndex((s) => !ticks.includes(s.id));
  const step = nextIndex >= 0 ? steps[nextIndex] : null;
  const leadItem = p.leadItem;
  return (
    <div data-slot="next-box">
      <p className="flex items-baseline justify-between gap-3 text-[12px] leading-4 text-(--qz-text)">
        <span>
          <span className="font-bold text-ink">Your next step</span> · {aboutOf(leadItem)} · {p.open} open for you
        </span>
        <span className="data text-ink">{step ? `${nextIndex + 1} of ${steps.length}` : `${steps.length} of ${steps.length}`}</span>
      </p>
      {step ? (
        <div key={step.id} className="enter mt-3 flex items-start gap-4" data-slot="next-step">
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
            <p className="text-[22px] leading-[28px] text-(--qz-ink)">{step.title}</p>
            <p className="mt-1.5 line-clamp-1 text-[12px] leading-4 text-(--qz-text)" data-slot="next-incident">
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
        <div className="mt-3 flex items-center gap-4" data-slot="next-step">
          <CheckKey checked onChange={() => void set(steps.at(-1)!.id, false)} label="Every step is done. Untick the last one" />
          <p className="text-[22px] leading-[28px] text-(--qz-ink)">Every step is done.</p>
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

/** An incident whose steps the reader started and left: one line to pick it up again. */
function ContinueLine({ started, signedIn, onOpen }: { started: string[]; signedIn: { csrf: string } | null; onOpen: (id: string) => void }) {
  const first = useIncidentSteps(started[0] ?? null);
  const { ticks } = useTicks(started[0] ?? null, first?.steps?.done ?? null, signedIn?.csrf ?? null);
  const total = first?.steps?.steps.length ?? 0;
  const left = total - (first?.steps?.steps.filter((s) => ticks.includes(s.id)).length ?? 0);
  if (!started.length || !first || left <= 0) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-4 border-t border-rule pt-4" data-slot="right-box" data-kind="continue">
      <p className="min-w-0 text-[12px] leading-5 text-(--qz-text)">
        <span className="font-bold text-ink">Continue</span> · {aboutOf(first.item)} ·{" "}
        <span data-slot="steps-left">
          {left} of {total} {total === 1 ? "step" : "steps"} left
        </span>
      </p>
      <button type="button" onClick={() => onOpen(first.item.id)} className="inline-flex items-center gap-2 rounded-[6px] bg-(--qz-ink) px-4 text-[14px] font-semibold text-(--qz-bg) min-h-9 flex-none px-3.5 text-[12px]" data-slot="continue">
        Continue
        <ArrowRight aria-hidden className="size-4" />
      </button>
    </div>
  );
}
