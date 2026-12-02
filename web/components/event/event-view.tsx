// One incident's own page (#11; rebuilt for #23). The owner turned down a long stack of equal
// sections on 2026-12-02 ("have it as tab or something … be more professional"), so the page is a
// header and tabs, after the tabbed detail pages of serious products (incident.io's incident,
// Stripe's payment, Linear's issue): their density and alignment, not their look.
//
// The header uses the full width: the kind and the evidence, the publisher's headline, one plain
// sentence on who was hit, the actions, and the picture at a fixed size beside them (a real photo,
// or the logo of an organisation that was involved; never a pattern behind words). Under it the
// key facts in one aligned row. Then the tabs: Overview (what happened and what to do; who was hit,
// whether it is among the reader's services, and the details), Timeline with its count, and
// Technical only when a source named a CVE. No tab exists to say there is nothing in it.
//
// Every string from the API is rendered as React text, never as HTML. Nothing here says a reader
// is compromised, and nothing says an organisation was hit unless a source's roles do (#22).
import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Affected } from "@/components/event/affected";
import { IncidentActions, ReportProblem } from "@/components/event/incident-actions";
import { IncidentTabs, type IncidentTab } from "@/components/event/incident-tabs";
import { LogoChip, OrgText } from "@/components/event/logo-chip";
import { ShowMore } from "@/components/event/show-more";
import { LocalTime } from "@/components/feed/local-time";
import { AiLabel } from "@/components/feed/story-parts";
import { PostPicture } from "@/components/posts/post-picture";
import { Todo } from "@/components/posts/todo";
import { Term } from "@/components/terms/term";
import type { FeedItem } from "@/lib/feed";
import { answer, organisationInvolved, photoOf, type Answer } from "@/lib/post";
import { termById, trustTerm } from "@/lib/terms";
import { cn } from "@/lib/utils";

/** What the incident was, as a noun phrase for the status sentence, where the type is one. */
const WAS_HIT_BY: Record<string, string> = {
  breach: "a data breach",
  ransomware: "a ransomware attack",
  attack: "a cyberattack",
  supply_chain: "a supply-chain attack",
};

/** The organisation itself said it happened (the verifier's "Confirmed by the company"). */
export const confirmedByOrganisation = (item: FeedItem) =>
  item.trust?.status === "confirmed" && /by the company$/i.test(item.trust.label);

/** A source's advice as steps: one per sentence, numbered only when there is more than one. */
export function steps(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“])|;\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const link = "text-ink underline decoration-rule decoration-1 underline-offset-4 hover:decoration-ink";

export function EventView({
  item,
  services = null,
  tab = "overview",
}: {
  item: FeedItem;
  services?: string[] | null;
  /** The tab the address asks for (`?tab=`); an unknown one opens the overview. */
  tab?: string;
}) {
  const a = answer(item);
  const sureTerm = a.sure ? trustTerm(a.sure.words) : undefined;
  const confirmed = confirmedByOrganisation(item);
  // The picture earns its place only as a real photo or the logo of an organisation involved; a
  // pattern behind the kind of event says nothing the kind line does not.
  const picture = Boolean(photoOf(item) || (item.logo && organisationInvolved(item)));

  const tabs: IncidentTab[] = [
    { id: "overview", label: "Overview", panel: <Overview item={item} a={a} services={services} /> },
    { id: "timeline", label: "Timeline", count: item.sources.length, panel: <Timeline item={item} /> },
  ];
  if (item.cves?.length) tabs.push({ id: "technical", label: "Technical", panel: <Technical item={item} /> });

  return (
    <article aria-labelledby="event-title" className="flex flex-col">
      <header
        className={cn("grid grid-cols-1 gap-x-12 gap-y-6", picture && "xl:grid-cols-[minmax(0,1fr)_340px]")}
        data-slot="header"
      >
        <div className="min-w-0 max-w-[820px] xl:order-first">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] leading-5 text-ink-3" data-slot="kind">
            {a.kind && <span className="font-medium text-ink-2">{a.kind}</span>}
            {a.kind && a.sure && <span aria-hidden>·</span>}
            {a.sure && (
              <span className={cn("inline-flex items-center gap-1", a.sure.claimed && "text-red-ink", a.sure.disputed && "line-through")}>
                {sureTerm ? <Term term={sureTerm}>{a.sure.words}</Term> : a.sure.words}
                {/* a tick only when the organisation itself has said so */}
                {confirmed && <BadgeCheck aria-label="Confirmed by the organisation" className="size-4 text-ink" strokeWidth={2} />}
              </span>
            )}
          </p>
          <h1
            id="event-title"
            className="mt-2 text-[28px] leading-[34px] font-bold tracking-[-0.025em] text-balance text-ink sm:text-[36px] sm:leading-[42px]"
          >
            {a.headline}
          </h1>
          <StatusLine item={item} a={a} />
          <div className="mt-6">
            <IncidentActions item={item} />
          </div>
        </div>
        {picture && (
          // Below the desktop's width a logo alone would take the column's width to show what the status line's
          // chip already does, so there only a photo leads the page.
          <div className={cn("min-w-0 max-w-[560px] max-xl:order-first", !photoOf(item) && "max-xl:hidden")} data-slot="anchor">
            {/* 16:9, the shape of most publishers' pictures; a graphic of another shape is shown
                whole rather than cut mid-word */}
            <PostPicture
              item={item}
              morph
              eager
              caption
              whole
              className="aspect-[16/9] rounded-[16px] [--logo-area:30cqw] [--logo-icon:24cqw]"
            />
          </div>
        )}
      </header>

      <KeyFacts item={item} />

      <div className="mt-10">
        <IncidentTabs tabs={tabs} initial={tab} label="About this incident" />
      </div>

      <div
        className="mt-14 flex flex-wrap items-center gap-3 border-t border-rule pt-6 text-[14px] leading-5 text-ink-3"
        data-slot="report"
      >
        Something wrong with this incident?
        <ReportProblem eventId={Number(item.id)} />
      </div>
    </article>
  );
}

/** One plain sentence: who was hit. */
function StatusLine({ item, a }: { item: FeedItem; a: Answer }) {
  const victims = item.victims ?? [];
  const names = (
    <>
      {victims.map((v, i) => (
        <span key={v.name}>
          {i > 0 && (i === victims.length - 1 ? " and " : ", ")}
          <LogoChip item={item} name={v.name} logoKey={v.key} />
        </span>
      ))}
    </>
  );
  let line: ReactNode;
  if (victims.length && a.sure?.claimed) line = <>The attackers name {names}. No one else has reported it.</>;
  else if (victims.length) {
    const by = item.eventTypeKey ? WAS_HIT_BY[item.eventTypeKey] : undefined;
    line = (
      <>
        {names} {victims.length > 1 ? "were" : "was"} hit{by ? ` by ${by}` : ""}.
      </>
    );
  } else if (a.involves) line = <>No organisation is named as hit. It concerns {a.involves}.</>;
  else line = <>No organisation is named as hit.</>;
  return (
    <p className="mt-3 text-[18px] leading-[27px] text-ink-2" data-slot="status">
      {line}
    </p>
  );
}

/** The key facts in one aligned row between hairlines: when, how many sources, how sure. */
function KeyFacts({ item }: { item: FeedItem }) {
  const outlets = new Set(item.sources.map((s) => s.publisher)).size;
  const last = item.sources.at(-1);
  const facts: { slot: string; label: ReactNode; value: ReactNode; sub?: ReactNode }[] = [
    { slot: "first", label: "First reported", value: <LocalTime iso={item.publishedAt} style="day" /> },
  ];
  if (item.sources.length > 1 && last && last.publishedAt !== item.publishedAt)
    facts.push({ slot: "latest", label: "Latest report", value: <LocalTime iso={last.publishedAt} style="day" /> });
  facts.push({
    slot: "sources",
    label: "Sources",
    value: `${outlets} ${outlets === 1 ? "outlet" : "outlets"}`,
    sub: `${item.sources.length} ${item.sources.length === 1 ? "report" : "reports"}`,
  });
  if (item.trust)
    facts.push({
      slot: "trust",
      label: "Evidence confidence",
      value: (
        <>
          {/* Said whole to a screen reader (the label, the score and the outlets together) as the
              score's name, never as hidden text: hidden text is still selected and copied, which
              doubled the score in a pasted page ("The Record80/100"). */}
          <span
            role="img"
            aria-label={`Trust: ${item.trust.label} · ${item.trust.score}/100 · Sources: ${item.trust.sources.join(", ")}`}
            className="tabular"
          >
            {item.trust.score}
            <span className="text-ink-3">/100</span>
          </span>
        </>
      ),
      sub: (
        <Link href="/how-we-score" className={cn(link, "text-ink-3")}>
          How we score
        </Link>
      ),
    });
  return (
    <dl
      className={cn(
        "mt-8 grid grid-cols-2 border-y border-rule sm:grid-flow-col sm:auto-cols-fr sm:grid-cols-none",
        // an odd fact on a phone spans the row rather than leaving a gap beside it
        "[&>div:last-child:nth-child(odd)]:col-span-2 sm:[&>div:last-child:nth-child(odd)]:col-span-1",
      )}
      aria-label="Key facts"
      data-slot="facts"
    >
      {facts.map((f, i) => (
        <div
          key={f.slot}
          className={cn(
            "flex min-w-0 flex-col gap-1 py-4",
            // hairlines between the facts; on a phone, between the two columns and the rows
            i % 2 === 1 ? "pl-4 max-sm:border-l max-sm:border-rule" : "max-sm:pr-4",
            i > 1 && "max-sm:border-t max-sm:border-rule",
            i > 0 && "sm:border-l sm:border-rule sm:pl-6",
          )}
          data-tile={f.slot}
        >
          <dt className="text-[13px] leading-[18px] text-ink-3">{f.label}</dt>
          <dd className="text-[17px] leading-6 font-bold text-ink tabular">{f.value}</dd>
          {f.sub && <dd className="text-[13px] leading-[18px] text-ink-3">{f.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Overview: the four questions. What happened and what to do at the left; who was hit, whether
 * it is among the reader's services, and the details at the right. */
function Overview({ item, a, services }: { item: FeedItem; a: Answer; services: string[] | null }) {
  const subject = Boolean(item.victims?.length || item.products?.[0] || item.vendors?.[0] || item.organization);
  return (
    <div className="grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
      <div className="flex min-w-0 max-w-[680px] flex-col gap-10">
        <Part id="event-what" title="What happened">
          {a.what ? (
            <ShowMore lines={8}>
              <p className="text-[17px] leading-[27px] text-ink">
                {a.what.ai && <AiLabel />}
                <OrgText item={item} text={a.what.text} />
              </p>
            </ShowMore>
          ) : (
            <p className="text-[16px] leading-[25px] text-ink-2">The sources give no more detail than the headline.</p>
          )}
        </Part>
        <Part id="event-do" title="What to do">
          {a.todo?.kind === "source" ? (
            <RecommendedSteps text={a.todo.text} />
          ) : a.todo ? (
            <Todo item={item} />
          ) : (
            // one quiet line, never a tab of its own: no source has advised anything yet
            <p className="text-[16px] leading-[25px] text-ink-2" data-slot="todo" data-kind="none">
              No source has said what to do yet.
            </p>
          )}
        </Part>
      </div>

      <div className="flex min-w-0 flex-col gap-10">
        {subject && (
          <Part id="event-affected" title="Are you affected?">
            <Affected item={item} services={services} />
          </Part>
        )}
        <Part id="event-details" title="Details">
          <Details item={item} a={a} />
        </Part>
      </div>
    </div>
  );
}

/** The details as aligned label and value rows; a row shows only when the data holds it. */
function Details({ item, a }: { item: FeedItem; a: Answer }) {
  const outlets = item.sources.filter((s, i) => item.sources.findIndex((x) => x.publisher === s.publisher) === i);
  const hit = item.victims?.[0]?.name;
  const cve = termById("cve");
  const rows: { slot: string; label: ReactNode; value: ReactNode }[] = [];
  if (a.kind) rows.push({ slot: "type", label: "Type", value: a.kind });
  if (confirmed(item)) rows.push({ slot: "confirmed", label: "Statement", value: <>{hit ?? item.organization ?? "The organisation"} has confirmed it</> });
  else if (hit) rows.push({ slot: "confirmed", label: "Statement", value: <>No statement from {hit} among the sources yet</> });
  if (item.eventTypeKey === "exploitation" || item.category === "exploited_vulnerability" || item.live)
    rows.push({ slot: "exploited", label: "Exploitation", value: "Being exploited, sources say" });
  else if (item.investigating) rows.push({ slot: "investigating", label: "Status", value: "Under investigation, a source says" });
  if (item.attackVector) rows.push({ slot: "vector", label: "How it worked", value: item.attackVector });
  if (item.threatActors?.length) rows.push({ slot: "actors", label: "Named by a source", value: item.threatActors.join(", ") });
  if (item.cves?.[0])
    rows.push({
      slot: "cve",
      label: cve ? <Term term={cve}>CVE</Term> : "CVE",
      value: (
        <>
          {item.cves[0]}
          {item.cves.length > 1 && <span className="text-ink-3"> and {item.cves.length - 1} more</span>}
        </>
      ),
    });
  rows.push({
    slot: "outlets",
    label: "Reported by",
    value: (
      // every outlet, each opening its own report
      <span role="group" aria-label="Evidence">
        {outlets.map((s, i) => (
          <span key={s.url}>
            {i > 0 && (i === outlets.length - 1 ? " and " : ", ")}
            <a href={s.url} target="_blank" rel="noopener noreferrer" title={s.headline} className={link}>
              {s.claim ? `${s.publisher} (attacker claim)` : s.publisher}
            </a>
          </span>
        ))}
      </span>
    ),
  });
  return (
    <dl className="grid grid-cols-[120px_minmax(0,1fr)] gap-x-4 text-[15px] leading-[22px]" data-slot="details">
      {rows.map((r) => (
        <div key={r.slot} className="col-span-2 grid grid-cols-subgrid border-t border-rule py-3 first:border-t-0 first:pt-0" data-fact={r.slot}>
          <dt className="text-ink-3">{r.label}</dt>
          <dd className="min-w-0 break-words text-ink">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const confirmed = confirmedByOrganisation;

/** Timeline: every report, in the order they were published, at the time they were published. */
function Timeline({ item }: { item: FeedItem }) {
  return (
    <ol aria-label="Timeline" className="flex max-w-[820px] flex-col">
      {item.sources.map((source) => (
        <li
          key={source.url}
          className="grid grid-cols-1 gap-x-8 gap-y-1 border-t border-rule py-4 text-[15px] leading-[22px] first:border-t-0 first:pt-0 sm:grid-cols-[176px_minmax(0,1fr)]"
        >
          <LocalTime iso={source.publishedAt} style="day-time" className="text-[14px] leading-[22px] text-ink-3 tabular" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[13px] leading-[18px] text-ink-3">
              {source.claim ? "Attacker claim, via " : ""}
              {source.publisher}
            </span>
            <a href={source.url} target="_blank" rel="noopener noreferrer" className={link}>
              {source.headline}
            </a>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Technical: the CVEs a source named, one per row, each with its public record. Only when there
 * are some. */
function Technical({ item }: { item: FeedItem }) {
  const cves = item.cves ?? [];
  return (
    <section aria-labelledby="event-technical" className="max-w-[820px]">
      <h2 id="event-technical" className="mb-3 text-[13px] leading-[18px] font-bold tracking-[0.02em] text-ink-3">
        Technical details
      </h2>
      <ul aria-label="CVE identifiers" className="flex flex-col text-[15px] leading-[22px]">
        {cves.map((id) => (
          <li
            key={id}
            className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-rule py-3 first:border-t-0 first:pt-0"
          >
            <span className="font-bold text-ink tabular">{id}</span>
            {/* only a well-formed identifier becomes a link to its public record */}
            {/^CVE-\d{4}-\d{4,}$/.test(id) && (
              <a
                href={`https://nvd.nist.gov/vuln/detail/${id}`}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(link, "text-[14px] text-ink-2")}
              >
                Its record at NVD
              </a>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-6 text-[14px] leading-5 text-ink-3">
        A CVE is a flaw&rsquo;s public identifier.{" "}
        <Link href="/terminology#cve" className={link}>
          What a CVE is
        </Link>
      </p>
    </section>
  );
}

/** The source's advice as short numbered steps (one sentence stays a sentence), quoted as theirs. */
function RecommendedSteps({ text }: { text: string }) {
  const list = steps(text);
  return (
    <div className="flex flex-col gap-3" data-slot="todo" data-kind="source">
      {list.length > 1 ? (
        <ol className="flex flex-col gap-2.5" aria-label="Steps">
          {list.map((step, i) => (
            <li key={i} className="grid grid-cols-[24px_minmax(0,1fr)] text-[17px] leading-[26px] text-ink">
              <span aria-hidden className="text-[15px] leading-[26px] text-ink-3 tabular">
                {i + 1}.
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[17px] leading-[26px] text-ink">{text}</p>
      )}
      <p className="text-[13px] leading-[18px] text-ink-3">In a source&rsquo;s own words. Check it against the vendor&rsquo;s advice.</p>
    </div>
  );
}

/** One named part of a tab: a small heading over its content. */
function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <div id={`${id}-part`} aria-labelledby={id} className="scroll-mt-6" data-section={id}>
      <h2 id={id} className="mb-3 text-[13px] leading-[18px] font-bold tracking-[0.02em] text-ink-3">
        {title}
      </h2>
      {children}
    </div>
  );
}
