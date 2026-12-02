// One incident's own page (#11; rebuilt for #23, then sectioned on the owner's words, 2026-12-02:
// "sectioned for recommended action, if they are affected, etc.", after a Gamma item page). Its
// anatomy, not its look: one visual anchor, one primary action, facts chunked into named sections
// between hairlines, the details as small tiles to scan.
//
// Desktop: two columns. At the left, held in view, the picture (the publisher's photo, or a
// designed tile) with what the incident affects under it. At the right, in order: the kind and the
// evidence, the publisher's headline, one plain sentence on who was hit, the primary action, a
// few icon-led facts, then the sections: Are you affected?, Recommended action, What happened, At
// a glance, Timeline, Technical details. A phone has the same order under the picture.
//
// Every string from the API is rendered as React text, never as HTML. Nothing here says a reader
// is compromised, and nothing says an organisation was hit unless a source's roles do (#22).
import {
  BadgeCheck,
  CalendarDays,
  CircleDashed,
  History,
  Search as SearchIcon,
  Siren,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Affected } from "@/components/event/affected";
import { IncidentActions, ReportProblem } from "@/components/event/incident-actions";
import { LogoChip, OrgText } from "@/components/event/logo-chip";
import { ShowMore } from "@/components/event/show-more";
import { LocalTime } from "@/components/feed/local-time";
import { AiLabel, TechnicalFacts } from "@/components/feed/story-parts";
import { PostPicture } from "@/components/posts/post-picture";
import { Todo } from "@/components/posts/todo";
import { Term } from "@/components/terms/term";
import type { FeedItem } from "@/lib/feed";
import { answer, type Answer } from "@/lib/post";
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

/** One plain sentence: who is affected, the page's equivalent of "Listed for 5 STX". */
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
    <p className="text-[18px] leading-[27px] text-ink-2" data-slot="status">
      {line}
    </p>
  );
}

/** Two to four facts the data holds, each led by its icon. */
function facts(item: FeedItem): { icon: LucideIcon; text: ReactNode; slot: string }[] {
  const out: { icon: LucideIcon; text: ReactNode; slot: string }[] = [
    {
      icon: CalendarDays,
      slot: "first",
      text: (
        <>
          First reported <LocalTime iso={item.publishedAt} style="full" className="font-mono text-[14px]" />
        </>
      ),
    },
  ];
  const last = item.sources.at(-1);
  if (item.sources.length > 1 && last && last.publishedAt !== item.publishedAt)
    out.push({
      icon: History,
      slot: "latest",
      text: (
        <>
          Latest report <LocalTime iso={last.publishedAt} style="full" className="font-mono text-[14px]" />
        </>
      ),
    });
  const hit = item.victims?.[0]?.name;
  if (confirmedByOrganisation(item))
    out.push({ icon: BadgeCheck, slot: "confirmed", text: <>{hit ?? item.organization ?? "The organisation"} has confirmed it</> });
  else if (hit) out.push({ icon: CircleDashed, slot: "confirmed", text: <>No statement from {hit} among the sources yet</> });
  if (item.eventTypeKey === "exploitation" || item.category === "exploited_vulnerability" || item.live)
    out.push({ icon: Siren, slot: "exploited", text: <>Being exploited, sources say</> });
  else if (item.investigating) out.push({ icon: SearchIcon, slot: "investigating", text: <>Under investigation, a source says</> });
  return out.slice(0, 4);
}

/** A source's advice as steps: one per sentence, numbered only when there is more than one. */
export function steps(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“])|;\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function EventView({ item, services = null }: { item: FeedItem; services?: string[] | null }) {
  const a = answer(item);
  const outlets = item.sources.filter((s, i) => item.sources.findIndex((x) => x.publisher === s.publisher) === i);
  const sureTerm = a.sure ? trustTerm(a.sure.words) : undefined;
  const confirmed = confirmedByOrganisation(item);
  const cve = termById("cve");

  return (
    <article
      aria-labelledby="event-title"
      className="grid grid-cols-1 gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:gap-x-16"
    >
      {/* the visual anchor: held in view beside the record on a desktop, first on a phone */}
      <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6 lg:self-start" data-slot="anchor">
        <PostPicture item={item} morph eager caption whole className="aspect-[16/10] rounded-[20px] [--logo-area:34cqw] [--logo-icon:24cqw] lg:aspect-[4/3]" />
        {(item.victims?.length || a.involves) && (
          <p className="text-[14px] leading-5 text-ink-3 max-lg:hidden" data-slot="affects">
            {item.victims?.length ? (a.sure?.claimed ? "Named by the attackers " : "Affects ") : "Concerns "}
            {item.victims?.length
              ? item.victims.map((v, i) => (
                  <span key={v.name}>
                    {i > 0 && ", "}
                    <LogoChip item={item} name={v.name} logoKey={v.key} />
                  </span>
                ))
              : <LogoChip item={item} name={item.products?.[0] ?? a.involves ?? ""} />}
          </p>
        )}
      </div>

      <div className="min-w-0 max-w-[680px]">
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
          className="mt-2 text-[30px] leading-[36px] font-bold tracking-[-0.025em] text-balance text-ink sm:text-[36px] sm:leading-[42px]"
        >
          {a.headline}
        </h1>
        <div className="mt-3">
          <StatusLine item={item} a={a} />
        </div>
        <div className="mt-5">
          <IncidentActions item={item} />
        </div>

        <ul className="mt-3 flex flex-col gap-2.5 border-t border-rule pt-5 text-[15px] leading-[22px] text-ink" aria-label="Facts">
          {facts(item).map(({ icon: Icon, text, slot }) => (
            <li key={slot} className="flex items-center gap-3" data-fact={slot}>
              <Icon aria-hidden className="size-[18px] flex-none text-ink-3" strokeWidth={1.75} />
              <span>{text}</span>
            </li>
          ))}
        </ul>

        <Section id="event-affected" title="Are you affected?">
          <Affected item={item} services={services} />
        </Section>

        <Section id="event-do" title="Recommended action">
          {a.todo?.kind === "source" ? (
            <RecommendedSteps text={a.todo.text} />
          ) : a.todo ? (
            <Todo item={item} />
          ) : (
            <p className="text-[17px] leading-[26px] text-ink-2" data-slot="todo" data-kind="none">
              No source has said what to do yet.
            </p>
          )}
        </Section>

        <Section id="event-what" title="What happened">
          {a.what ? (
            <ShowMore lines={5}>
              <p className="text-[17px] leading-[27px] text-ink">
                {a.what.ai && <AiLabel />}
                <OrgText item={item} text={a.what.text} />
              </p>
            </ShowMore>
          ) : (
            <p className="text-[17px] leading-[27px] text-ink-2">No source has described it in more detail yet.</p>
          )}
        </Section>

        <Section id="event-glance" title="At a glance">
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-slot="glance">
            {a.kind && <Tile label="Type" value={a.kind} />}
            {item.trust && (
              <Tile
                label="Evidence confidence"
                value={
                  <>
                    {/* said whole to a screen reader: the label, the score and the outlets together */}
                    <span className="sr-only" aria-label="Trust" role="note">
                      {item.trust.label} · {item.trust.score}/100 · Sources: {item.trust.sources.join(", ")}
                    </span>
                    <span aria-hidden className="font-mono tabular">
                      {item.trust.score}
                      <span className="text-[13px] font-normal text-ink-3">/100</span>
                    </span>
                  </>
                }
                sub={
                  <Link href="/how-we-score" className="underline decoration-rule underline-offset-4 hover:decoration-ink">
                    How we score
                  </Link>
                }
                slot="trust"
              />
            )}
            <Tile
              label="Sources"
              value={`${outlets.length} ${outlets.length === 1 ? "outlet" : "outlets"}`}
              sub={`${item.sources.length} ${item.sources.length === 1 ? "report" : "reports"}`}
              slot="sources"
            />
            {item.cves?.[0] && (
              <Tile
                label={cve ? <Term term={cve}>CVE</Term> : "CVE"}
                value={<span className="font-mono text-[14px]">{item.cves[0]}</span>}
                sub={
                  <>
                    {item.cves.length > 1 && `and ${item.cves.length - 1} more · `}
                    <Link href="/terminology#cve" className="underline decoration-rule underline-offset-4 hover:decoration-ink">
                      What a CVE is
                    </Link>
                  </>
                }
                slot="cve"
              />
            )}
            {item.attackVector && <Tile label="How it worked" value={item.attackVector} slot="vector" />}
            {Boolean(item.threatActors?.length) && (
              <Tile label="Named by a source" value={item.threatActors!.join(", ")} slot="actors" />
            )}
          </dl>
          {/* every outlet, each opening its own report */}
          <p className="mt-4 text-[15px] leading-[22px] text-ink-2" role="group" aria-label="Evidence">
            Read at{" "}
            {outlets.map((s, i) => (
              <span key={s.url}>
                {i > 0 && (i === outlets.length - 1 ? " and " : ", ")}
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={s.headline}
                  className="text-ink underline decoration-rule decoration-1 underline-offset-4 hover:decoration-ink"
                >
                  {s.claim ? `${s.publisher} (attacker claim)` : s.publisher}
                </a>
              </span>
            ))}
            .
          </p>
        </Section>

        <Section id="event-timeline" title="Timeline">
          {/* Every source, in the order they published, at the time they published. */}
          <ol aria-labelledby="event-timeline" className="flex flex-col gap-4">
            {item.sources.map((source) => (
              <li key={source.url} className="flex flex-col gap-1 text-[15px] leading-[22px]">
                <span className="text-[13px] leading-[18px] text-ink-3">
                  <LocalTime iso={source.publishedAt} style="full" className="font-mono text-[12px]" />
                  {" · "}
                  {source.claim ? "Attacker claim, via " : ""}
                  {source.publisher}
                </span>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-ink underline decoration-rule decoration-1 underline-offset-[3px] hover:decoration-ink"
                >
                  {source.headline}
                </a>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap items-center gap-3 text-[14px] leading-5 text-ink-3" data-slot="report">
            Something wrong with this incident?
            <ReportProblem eventId={Number(item.id)} />
          </div>
        </Section>

        {/* only when there is something technical to say (an empty "None named" row is noise) */}
        {Boolean(item.cves?.length) && (
          <Section id="event-technical" title="Technical details" region>
            <TechnicalFacts item={item} sources={false} only="technical" className="" />
          </Section>
        )}
      </div>
    </article>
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
            <li key={i} className="grid grid-cols-[28px_minmax(0,1fr)] text-[17px] leading-[26px] text-ink">
              <span aria-hidden className="font-mono text-[14px] leading-[26px] text-ink-3 tabular">
                {i + 1}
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

/** One small bordered tile in At a glance: its label over its value. */
function Tile({ label, value, sub, slot }: { label: ReactNode; value: ReactNode; sub?: ReactNode; slot?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-[12px] border border-rule px-3.5 py-3" data-tile={slot}>
      <dt className="text-[12px] leading-4 text-ink-3">{label}</dt>
      <dd className="text-[15px] leading-[21px] font-bold break-words text-ink">{value}</dd>
      {sub && <dd className="text-[12px] leading-4 text-ink-3">{sub}</dd>}
    </div>
  );
}

/** One named section of the record, after a hairline. */
function Section({
  id,
  title,
  region = false,
  children,
}: {
  id: string;
  title: string;
  /** A landmark of its own (the technical details are reached directly). */
  region?: boolean;
  children: ReactNode;
}) {
  const Tag = region ? "section" : "div";
  return (
    <Tag
      id={region ? undefined : `${id}-part`}
      aria-labelledby={region ? id : undefined}
      className="mt-8 scroll-mt-6 border-t border-rule pt-6"
      data-section={id}
    >
      <h2 id={id} className="mb-3 text-[18px] leading-6 font-bold tracking-[-0.01em] text-ink">
        {title}
      </h2>
      {children}
    </Tag>
  );
}
