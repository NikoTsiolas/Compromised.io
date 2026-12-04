// One incident's own page (#11; rebuilt for #23; rebuilt again for the version 1 layouts, #29,
// direction D1, which the owner picked on 2026-12-02 after calling the tabbed page "so bleak").
// One page, no tabs: what a reader needs first comes first.
//
// The header keeps the publisher's own headline (the rule set after the false "Okta data
// breach"), one plain sentence on who was hit, the actions, and the picture beside them. Then the
// verdict across the full width, between rules. Then two columns: the main one leads with what to
// do (tickable steps), then what happened, what was involved, how sure this is and the timeline,
// and ends with reactions and views; the side one holds whether it touches the reader's services,
// the organisation's record in our log, related incidents, a link to pass on and the reports. On
// a phone the side column follows the story.
//
// Every field from the incident-substance API is optional: most real incidents are thin, and the
// page must look finished with no verdict, no guidance and nothing known about what was taken.
// Every string from the API is rendered as React text, never as HTML. Nothing here says a reader
// is compromised, and nothing says an organisation was hit unless a source's roles do (#22).
import Link from "next/link";
import type { ReactNode } from "react";

import { Affected } from "@/components/event/affected";
import { IncidentActions, ReportProblem } from "@/components/event/incident-actions";
import { LogoChip, OrgText } from "@/components/event/logo-chip";
import { ShowMore } from "@/components/event/show-more";
import { LocalTime } from "@/components/feed/local-time";
import { ScoreGauge } from "@/components/bencho-pro/score-gauge";
import { AiLabel } from "@/components/feed/story-parts";
import { Involved, InvolvedLine } from "@/components/incident/involved";
import { Reactions } from "@/components/incident/reactions";
import { ShareBox } from "@/components/incident/share-box";
import { Record, Related, Reports } from "@/components/incident/side";
import { Steps } from "@/components/incident/steps";
import { Verdict, VerdictPill } from "@/components/incident/verdict";
import { PlaceGlobe } from "@/components/incident/place-globe";
import { PostPicture } from "@/components/posts/post-picture";
import { Term } from "@/components/terms/term";
import { isNote, REACTION_KINDS, type EventDetail, type Reactions as Counts } from "@/lib/api";
import { COUNTRY_POINTS } from "@/lib/country-points";
import { utcDay } from "@/lib/time";
import { eventPath } from "@/lib/event";
import type { FeedItem } from "@/lib/feed";
import { answer, organisationInvolved, photoOf, type Answer } from "@/lib/post";
import { termById } from "@/lib/terms";
import { cn } from "@/lib/utils";
import { shortAction } from "@/lib/action-label";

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

const link = "text-ink underline decoration-rule decoration-1 underline-offset-4 hover:decoration-ink";

const NO_REACTIONS = Object.fromEntries(REACTION_KINDS.map((k) => [k, 0])) as Counts;

/** What the page knows about the reader: their services, and the forgery token their changes carry. */
export type Reader = { services: string[] | null; csrf: string | null; displayName?: string | null };

export function EventView({ item, detail, reader }: { item: FeedItem; detail: EventDetail; reader: Reader }) {
  const a = answer(item);
  const confirmed = confirmedByOrganisation(item);
  // The picture earns its place only as a real photo or the logo of an organisation involved.
  // every incident has a picture: its photo, else a designed tile (the owner: a picture on every
  // post; round 4 audit: the Act now pages were the barest)
  const picture = true;
  // a long headline (a CISA catalog title runs to four lines) is set smaller, so the verdict,
  // not the headline, is the biggest thing on the page
  const long = a.headline.length > 90;
  const customersOf = item.victims?.[0]?.name ?? (item.hit ? (item.organization ?? null) : null);
  const subject = Boolean(item.victims?.length || item.products?.[0] || item.vendors?.[0] || item.organization);
  const guidance = detail.guidance ?? null;
  const advice = detail.source_advice ?? (item.actionLine ? { text: item.actionLine, publisher: item.publisher, url: item.url } : null);
  // steps to tick; one that takes no time is a note, not counted (components/incident/steps.tsx)
  const stepsCount = guidance?.steps.filter((s) => !isNote(s)).length ?? 0;
  // the organisation the API's stated country belongs to: the victim, else the one it is filed under
  const placeOf = item.victims?.[0]?.name ?? item.organization ?? null;
  // Only where someone was hit: for a flaw with no victim the API's country is the maker's
  // headquarters, which is not where anything happened (incident-substance session, 2026-12-02).
  const placed = detail.organisation_history ? detail.organisation_country : null;
  const place = Boolean(placed && COUNTRY_POINTS[placed.code]);

  const incidentActions = (
    <IncidentActions
      item={item}
      quiet={stepsCount > 0}
      sharer={reader.csrf ? { csrf: reader.csrf, displayName: reader.displayName ?? null } : null}
      inServices={
        reader.services && item.organization
          ? reader.services.some((n) => n.toLowerCase() === item.organization!.toLowerCase() || n === item.organizationKey)
          : null
      }
      extras={{
        verdict: detail.verdict ? { label: detail.verdict.label, reason: detail.verdict.reason, ai: detail.verdict.ai_assisted } : null,
        steps: guidance?.steps.map((s) => s.title) ?? [],
      }}
    />
  );

  // the first thing a reader can do here is the action they followed from Home: the same short
  // label, leading to the steps (or, with no steps, Watch in the actions beside it)
  const first = stepsCount > 0 ? shortAction(item, false) : null;

  return (
    <article aria-labelledby="event-title" className="flex flex-col" data-level={detail.verdict?.level}>
      {/* the header as Home's lead story: the verdict's pill, the headline, the verdict's one plain
          sentence, the first action; the rounded picture beside it */}
      <header className="grid grid-cols-1 gap-[22px] lg:grid-cols-2 lg:gap-10 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:gap-12" data-slot="header">
        <div className="flex min-w-0 flex-col">
          {detail.verdict && (
            <div className="mb-5" data-slot="verdict-pill">
              <VerdictPill verdict={detail.verdict} />
            </div>
          )}
          <h1
            id="event-title"
            className={cn(
              "font-semibold text-balance text-ink",
              long ? "text-[1.75rem] leading-[2.125rem] sm:text-[2.25rem] sm:leading-[2.625rem]" : "text-[2rem] leading-[2.375rem] sm:text-[2.75rem] sm:leading-[3.125rem]",
            )}
            style={{ letterSpacing: "-0.025em" }}
          >
            {a.headline}
          </h1>
          <div className="mt-5" data-slot={detail.verdict ? "verdict" : "glance-verdict"} data-level={detail.verdict?.level}>
            {detail.verdict ? (
              <Verdict verdict={detail.verdict} customersOf={customersOf} />
            ) : (
              <p className="text-[1rem] leading-6 text-ink-2">{a.kind ? `${a.kind}. ` : ""}There is no verdict for this kind of report.</p>
            )}
          </div>
          <div>
            <StatusLine item={item} a={a} />
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem] leading-[1.125rem] text-ink-3" data-slot="kind">
              {a.kind && <span>{a.kind}</span>}
              {a.kind && <span aria-hidden>·</span>}
              <span>
                {/* a CISA catalog entry's date is when CISA listed it, not when it was first reported */}
                {item.dateKind === "listed" ? <>Added to CISA&rsquo;s list on {utcDay(item.publishedAt)}</> : <>First reported <LocalTime iso={item.publishedAt} style="day" /></>}
              </span>
            </p>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3" data-slot="first-action">
            {first && (
              <a href="#event-do-part" className="inline-flex items-center rounded-[6px] bg-(--c-action) px-[17px] py-[13px] pointer-coarse:py-[15px] text-[13.5px] leading-none font-semibold whitespace-nowrap text-(--c-bg)" aria-label={item.firstStep ?? first} data-slot="first-step-link">
                {first}
              </a>
            )}
            {incidentActions}
          </div>
        </div>
        {picture && (
          <div className="min-w-0 self-start max-lg:hidden" data-slot="anchor">
            {/* wide and whole (the owner, 2026-12-03, night: "make the image a bit larger wide wise
                on the top. it seems cut off"): a publisher's 16:9 picture fits as sent */}
            <PostPicture item={item} morph eager caption whole className="aspect-[1.91/1] rounded-[14px] [--logo-area:30cqw] [--logo-icon:24cqw]" />
          </div>
        )}
      </header>

      {/* how sure, and where: two instruments in ink and grey on one hairline (red only where a
          place's verdict is Act now) */}
      {(item.trust || place) && (
        <section aria-label="At a glance" className="mt-10 grid grid-cols-1 gap-8 border-y border-rule py-8 sm:mt-14 lg:grid-cols-2 lg:gap-10 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:gap-12" data-slot="glance">
          {/* on the header's columns: how sure under the words, where under the picture */}
          {item.trust && (
            <div className="flex min-w-0 items-center gap-6" data-section="event-sure" id="event-sure-part">
              <div className="flex-none">
                <ScoreGauge score={item.trust.score} band={item.trust.label} />
              </div>
              <div className="min-w-0">
                <h2 className="text-[0.875rem] leading-5 font-semibold text-ink" id="event-sure">
                  How sure this is
                </h2>
                <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 text-[0.8125rem] leading-[1.125rem] text-ink-3">
                  <span data-tile="trust">
                    <span role="img" aria-label={`Trust: ${item.trust.label} · ${item.trust.score}/100 · Sources: ${item.trust.sources.join(", ")}`}>
                      {item.trust.sources.slice(0, 3).join(", ")}
                      {item.trust.sources.length > 3 ? ` and ${item.trust.sources.length - 3} more` : ""}
                    </span>
                  </span>
                  <Link href="/how-we-score" className={cn(link, "text-ink-3")}>
                    How we score
                  </Link>
                </p>
              </div>
            </div>
          )}
          {place && <PlaceGlobe country={placed} organisation={placeOf} level={detail.verdict?.level} size={132} className="min-w-0 gap-6" />}
        </section>
      )}

      <div className="mt-10 grid grid-cols-1 gap-x-14 gap-y-12 sm:mt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
        <div className="flex min-w-0 flex-col gap-12">
          <Part id="event-do" title="What to do" aside={stepsCount > 0 ? `${stepsCount} ${stepsCount === 1 ? "step" : "steps"}` : undefined}>
            <Steps event={Number(item.id)} guidance={guidance} advice={advice} progress={detail.progress ?? null} csrf={reader.csrf} />
          </Part>

          {picture && (
            <div className="lg:hidden max-lg:order-first" data-slot="anchor-narrow">
              <PostPicture item={item} caption whole className="aspect-[1.91/1] rounded-[12px] [--logo-area:30cqw] [--logo-icon:24cqw]" />
            </div>
          )}

          <Part id="event-what" title="What happened">
            {a.what ? (
              <>
                <ShowMore lines={6}>
                  <p className="text-[1.0625rem] leading-[1.6875rem] text-ink">
                    {a.what.ai && <AiLabel />}
                    <OrgText item={item} text={a.what.text} />
                  </p>
                </ShowMore>
                {/* a publisher's excerpt cut off by its own feed: the rest is theirs to read */}
                {!a.what.ai && /(…|\.\.\.)$/.test(a.what.text) && item.url && (
                  <p className="mt-2 text-[0.9375rem] leading-[1.375rem]">
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className={cn(link, "text-ink-2")} data-slot="read-on">
                      Read the rest at {item.publisher}
                    </a>
                  </p>
                )}
              </>
            ) : (
              <p className="text-[1rem] leading-[1.5625rem] text-ink-2">The sources give no more detail than the headline.</p>
            )}
            {detail.impact && !detail.impact.data_types.length && item.isIncident !== false && Boolean(item.victims?.length) && (
              <InvolvedLine impact={detail.impact} />
            )}
          </Part>

          {detail.impact && detail.impact.data_types.length > 0 && (
            <Part id="event-involved" title="What was involved">
              <Involved impact={detail.impact} />
            </Part>
          )}
        </div>

        <aside aria-label="About this incident" className="flex min-w-0 flex-col gap-8 max-lg:order-last">
          {subject && (
            <section aria-labelledby="event-affected" className="border-t border-rule pt-5 lg:border-t-0 lg:pt-0" data-section="event-affected">
              <h2 id="event-affected" className="mb-3 text-[1rem] leading-[1.375rem] font-semibold text-ink">
                Are you affected?
              </h2>
              <Affected item={item} services={reader.services} />
            </section>
          )}
          {detail.organisation_history && <Record history={detail.organisation_history} />}
          {detail.related && detail.related.length > 0 && <Related related={detail.related} />}
          <ShareBox path={eventPath(Number(item.id))} customersOf={customersOf} />
          <Reports item={item} />
        </aside>

        {/* the evidence, side by side across the full width */}
        <div className="grid min-w-0 grid-cols-1 gap-x-14 gap-y-12 border-t border-rule pt-10 lg:col-span-2 lg:grid-cols-2" data-slot="story">
          <Part id="event-timeline" title="Timeline" aside={`${item.sources.length} ${item.sources.length === 1 ? "report" : "reports"}`}>
            <Timeline item={item} />
          </Part>
          <Facts item={item} confirmed={confirmed} />
          <div className="border-t border-rule pt-8 lg:col-span-2">
            <Reactions
              event={Number(item.id)}
              counts={detail.reactions ?? NO_REACTIONS}
              mine={detail.my_reactions ?? null}
              csrf={reader.csrf}
              views={detail.views ?? 0}
            />
          </div>
        </div>
      </div>

      <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-rule pt-6 text-[0.875rem] leading-5 text-ink-3" data-slot="report">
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
    <p className="mt-4 text-[1.125rem] leading-[1.625rem] text-ink-2" data-slot="status">
      {line}
    </p>
  );
}

/** Details beside the timeline: the facts a source states about the incident, each only when the
 * data holds it, and every CVE with its public record. Nothing when there is nothing. */
function Facts({ item, confirmed }: { item: FeedItem; confirmed: boolean }) {
  const hit = item.victims?.[0]?.name;
  const cve = termById("cve");
  const rows: { slot: string; label: ReactNode; value: ReactNode }[] = [];
  if (confirmed) rows.push({ slot: "confirmed", label: "Statement", value: <>{hit ?? item.organization ?? "The organisation"} has confirmed it</> });
  else if (hit) rows.push({ slot: "confirmed", label: "Statement", value: <>No statement from {hit} among the sources yet</> });
  if (item.eventTypeKey === "exploitation" || item.category === "exploited_vulnerability" || item.live)
    rows.push({ slot: "exploited", label: "Attacks", value: "Being used in attacks, sources say" });
  else if (item.investigating) rows.push({ slot: "investigating", label: "Status", value: "Under investigation, a source says" });
  if (item.attackVector) rows.push({ slot: "vector", label: "How it worked", value: item.attackVector });
  if (item.threatActors?.length) rows.push({ slot: "actors", label: "Named by a source", value: item.threatActors.join(", ") });
  for (const id of item.cves ?? [])
    rows.push({
      slot: "cve",
      label: cve ? <Term term={cve}>CVE</Term> : "CVE",
      value: /^CVE-\d{4}-\d{4,}$/.test(id) ? (
        <a href={`https://nvd.nist.gov/vuln/detail/${id}`} target="_blank" rel="noopener noreferrer" className={link}>
          {id}
        </a>
      ) : (
        id
      ),
    });
  if (!rows.length) return null;
  return (
    <Part id="event-details" title="Details">
      <dl className="grid grid-cols-[132px_minmax(0,1fr)] gap-x-4 text-[0.9375rem] leading-[1.375rem]" data-slot="details">
        {rows.map((r, i) => (
          <div key={`${r.slot}-${i}`} className="col-span-2 grid grid-cols-subgrid border-t border-rule py-2.5 first:border-t-0 first:pt-0" data-fact={r.slot}>
            <dt className="text-ink-3">{r.label}</dt>
            <dd className="min-w-0 break-words text-ink">{r.value}</dd>
          </div>
        ))}
      </dl>
    </Part>
  );
}

/** Timeline: every report, in the order they were published, at the time they were published. */
function Timeline({ item }: { item: FeedItem }) {
  return (
    <ol aria-label="Timeline" className="timeline flex max-w-[820px] flex-col">
      {item.sources.map((source) => (
        <li key={source.url} className="relative grid grid-cols-[18px_minmax(0,1fr)] gap-x-3 pb-5 text-[0.9375rem] leading-[1.375rem] last:pb-0">
          <span aria-hidden className={cn("timeline-dot mt-[6px] size-2.5 rounded-[2px]", source.claim ? "bg-(--c-red)" : "bg-ink")} />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[0.8125rem] leading-[1.125rem] text-ink-3">
              <LocalTime iso={source.publishedAt} style="day-time" className="tabular" />
              {" · "}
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

/** One named part of the page: a heading over its content, with a quiet count beside it. */
function Part({ id, title, aside, children }: { id: string; title: string; aside?: string; children: ReactNode }) {
  return (
    <section id={`${id}-part`} aria-labelledby={id} className="scroll-mt-6" data-section={id}>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 id={id} className="text-[1.625rem] leading-[1.875rem] font-semibold text-ink">
          {title}
        </h2>
        {aside && <span className="text-[0.875rem] leading-5 text-ink-3 tabular">{aside}</span>}
      </div>
      {children}
    </section>
  );
}
