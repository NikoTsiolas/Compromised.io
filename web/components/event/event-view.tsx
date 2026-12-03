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
import { Database, Gauge, Hash, History, ListChecks, Newspaper, type LucideIcon } from "lucide-react";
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
import { Verdict } from "@/components/incident/verdict";
import { PlaceGlobe } from "@/components/incident/place-globe";
import { PostPicture } from "@/components/posts/post-picture";
import { Term } from "@/components/terms/term";
import { REACTION_KINDS, type EventDetail, type Reactions as Counts } from "@/lib/api";
import { COUNTRY_POINTS } from "@/lib/country-points";
import { eventPath } from "@/lib/event";
import type { FeedItem } from "@/lib/feed";
import { answer, organisationInvolved, photoOf, type Answer } from "@/lib/post";
import { termById } from "@/lib/terms";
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

const link = "text-ink underline decoration-rule decoration-1 underline-offset-4 hover:decoration-ink";

const NO_REACTIONS = Object.fromEntries(REACTION_KINDS.map((k) => [k, 0])) as Counts;

/** What the page knows about the reader: their services, and the forgery token their changes carry. */
export type Reader = { services: string[] | null; csrf: string | null; displayName?: string | null };

export function EventView({ item, detail, reader }: { item: FeedItem; detail: EventDetail; reader: Reader }) {
  const a = answer(item);
  const confirmed = confirmedByOrganisation(item);
  // The picture earns its place only as a real photo or the logo of an organisation involved.
  const picture = Boolean(photoOf(item) || (item.logo && organisationInvolved(item)));
  const customersOf = item.victims?.[0]?.name ?? (item.hit ? (item.organization ?? null) : null);
  const subject = Boolean(item.victims?.length || item.products?.[0] || item.vendors?.[0] || item.organization);
  const guidance = detail.guidance ?? null;
  const advice = detail.source_advice ?? (item.actionLine ? { text: item.actionLine, publisher: item.publisher, url: item.url } : null);
  const stepsCount = guidance?.steps.length ?? 0;
  // the organisation the API's stated country belongs to: the victim, else the one it is filed under
  const placeOf = item.victims?.[0]?.name ?? item.organization ?? null;
  // Only where someone was hit: for a flaw with no victim the API's country is the maker's
  // headquarters, which is not where anything happened (incident-substance session, 2026-12-02).
  const placed = detail.organisation_history ? detail.organisation_country : null;
  const place = Boolean(placed && COUNTRY_POINTS[placed.code]);

  return (
    <article aria-labelledby="event-title" className="flex flex-col" data-level={detail.verdict?.level}>
      <header
        className={cn("grid grid-cols-1 gap-x-12 gap-y-6", (picture || place) && "xl:grid-cols-[minmax(0,1fr)_380px]")}
        data-slot="header"
      >
        <div className="min-w-0 max-w-[860px] xl:order-first">
          <h1
            id="event-title"
            className="text-[26px] leading-[32px] font-bold tracking-[-0.02em] text-balance text-ink sm:text-[34px] sm:leading-[40px]"
          >
            {a.headline}
          </h1>
          <StatusLine item={item} a={a} />
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] leading-5 text-ink-3" data-slot="kind">
            {a.kind && <span>{a.kind}</span>}
            {a.kind && <span aria-hidden>·</span>}
            <span>
              First reported <LocalTime iso={item.publishedAt} style="day" />
            </span>
            {/* said once: where the globe names the place, the line does not */}
            {detail.organisation_country && detail.organisation_history && !place && (
              <>
                <span aria-hidden>·</span>
                <span data-slot="country">Based in {detail.organisation_country.name}</span>
              </>
            )}
          </p>
          <div className="mt-5 sm:mt-6">
            <IncidentActions
              item={item}
              sharer={reader.csrf ? { csrf: reader.csrf, displayName: reader.displayName ?? null } : null}
              extras={{
                verdict: detail.verdict ? { label: detail.verdict.label, reason: detail.verdict.reason, ai: detail.verdict.ai_assisted } : null,
                steps: guidance?.steps.map((s) => s.title) ?? [],
              }}
            />
          </div>
        </div>
        {(picture || place) && (
          // Beside the headline on a desktop only: the picture, and under it where the
          // organisation is based. Narrower, the headline, the verdict and the first step come
          // first (D1 at 390), and both follow What to do (below).
          <div className="flex min-w-0 max-w-[560px] flex-col gap-4 max-xl:hidden">
            {picture && (
              <div className="min-w-0" data-slot="anchor">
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
            <PlaceGlobe country={placed} organisation={placeOf} level={detail.verdict?.level} />
          </div>
        )}
      </header>

      {detail.verdict && (
        <div className="mt-4 sm:mt-8">
          <Verdict verdict={detail.verdict} customersOf={customersOf} reports={item.sources.length} />
        </div>
      )}

      {/* What to do beside the side column; then the story across the full width in two columns,
          so the page uses its width all the way down (the owner has asked for no empty half).
          On a phone: what to do, the story, then the side column. */}
      <div
        className={cn(
          "grid grid-cols-1 gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]",
          detail.verdict ? "mt-6 sm:mt-10" : "mt-10 border-t border-rule pt-10",
        )}
      >
        <div className="flex min-w-0 max-w-[760px] flex-col gap-14">
          <Part
            id="event-do"
            title="What to do"
            icon={ListChecks}
            tone="done"
            aside={stepsCount > 0 ? `${stepsCount} ${stepsCount === 1 ? "step" : "steps"}` : undefined}
          >
            <Steps event={Number(item.id)} guidance={guidance} advice={advice} progress={detail.progress ?? null} csrf={reader.csrf} />
          </Part>

          {(photoOf(item) || place) && (
            <div className="flex flex-col gap-5 xl:hidden" data-slot="anchor-narrow">
              {photoOf(item) && (
                <PostPicture item={item} caption whole className="aspect-[16/9] rounded-[16px] [--logo-area:30cqw] [--logo-icon:24cqw]" />
              )}
              <PlaceGlobe country={placed} organisation={placeOf} level={detail.verdict?.level} size={132} />
            </div>
          )}
          <Part id="event-what" title="What happened" icon={Newspaper}>
            {a.what ? (
              <>
                <ShowMore lines={8}>
                  <p className="text-[17px] leading-[27px] text-ink">
                    {a.what.ai && <AiLabel />}
                    <OrgText item={item} text={a.what.text} />
                  </p>
                </ShowMore>
                {/* a publisher's excerpt cut off by its own feed: the rest is theirs to read, outside
                    the clamp so the link always shows whole */}
                {!a.what.ai && /(…|\.\.\.)$/.test(a.what.text) && item.url && (
                  <p className="mt-2 text-[15px] leading-[22px]">
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className={cn(link, "text-ink-2")} data-slot="read-on">
                      Read the rest at {item.publisher}
                    </a>
                  </p>
                )}
              </>
            ) : (
              <p className="text-[16px] leading-[25px] text-ink-2">The sources give no more detail than the headline.</p>
            )}
            {/* With no kind of data named, what was involved is one line here, never a heading
                over a blank. A flaw in a product says what it is in its steps instead. */}
            {detail.impact && !detail.impact.data_types.length && item.isIncident !== false && Boolean(item.victims?.length) && (
              <InvolvedLine impact={detail.impact} />
            )}
          </Part>

          <Part id="event-sure" title="How sure this is" icon={Gauge} tone="evidence">
            <Sure item={item} a={a} confirmed={confirmed} />
          </Part>

        </div>

        <aside aria-label="About this incident" className="flex min-w-0 flex-col gap-10 max-lg:order-last">
          {subject && (
            <section aria-labelledby="event-affected" className="border-t border-rule pt-5 lg:border-t-0 lg:pt-0" data-section="event-affected">
              <h2 id="event-affected" className="mb-3 text-[15px] leading-[22px] font-bold text-ink">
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

        <div className="grid min-w-0 grid-cols-1 gap-x-16 gap-y-14 border-t border-rule pt-12 lg:col-span-2 lg:grid-cols-2" data-slot="story">
          {detail.impact && detail.impact.data_types.length > 0 && (
            <div className="lg:col-span-2">
              <Part id="event-involved" title="What was involved" icon={Database} tone="verdict">
                <Involved impact={detail.impact} />
              </Part>
            </div>
          )}

          <div className={cn(!item.cves?.length && "lg:col-span-2")}>
            <Part id="event-timeline" title="Timeline" icon={History} tone="evidence" aside={`${item.sources.length} ${item.sources.length === 1 ? "report" : "reports"}`}>
              <Timeline item={item} />
            </Part>
          </div>

          {item.cves && item.cves.length > 0 && <Technical item={item} />}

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

/** How sure this is: the API's own label, the score with how it is worked out, and the facts a
 * source states about the incident, each only when the data holds it. */
function Sure({ item, a, confirmed }: { item: FeedItem; a: Answer; confirmed: boolean }) {
  const hit = item.victims?.[0]?.name;
  const cve = termById("cve");
  const rows: { slot: string; label: ReactNode; value: ReactNode }[] = [];
  if (confirmed) rows.push({ slot: "confirmed", label: "Statement", value: <>{hit ?? item.organization ?? "The organisation"} has confirmed it</> });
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
  return (
    <div className="grid grid-cols-1 items-start gap-x-8 gap-y-5 sm:grid-cols-[minmax(0,300px)_minmax(0,1fr)]" data-slot="sure">
      {item.trust && <ScoreGauge score={item.trust.score} band={item.trust.label} />}
      <div className="flex min-w-0 flex-col gap-4">
      {a.sure && item.trust && (
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <p className="flex items-baseline gap-3 text-[14px] leading-5 text-ink-3">
            <span data-tile="trust">
              Evidence confidence{" "}
              {/* Said whole to a screen reader (the label, the score and the outlets together) as
                  the score's name, never as hidden text: hidden text is still selected and copied,
                  which doubled the score in a pasted page ("The Record80/100"). */}
              <span
                role="img"
                aria-label={`Trust: ${item.trust.label} · ${item.trust.score}/100 · Sources: ${item.trust.sources.join(", ")}`}
                className="font-mono text-[15px] font-medium text-ink tabular"
              >
                {item.trust.score}
                <span className="text-ink-3">/100</span>
              </span>
            </span>
            <Link href="/how-we-score" className={cn(link, "text-ink-3")}>
              How we score
            </Link>
          </p>
        </div>
      )}
      {rows.length > 0 && (
        <dl className="grid grid-cols-[132px_minmax(0,1fr)] gap-x-4 text-[15px] leading-[22px]" data-slot="details">
          {rows.map((r) => (
            <div key={r.slot} className="col-span-2 grid grid-cols-subgrid border-t border-rule py-3" data-fact={r.slot}>
              <dt className="text-ink-3">{r.label}</dt>
              <dd className="min-w-0 break-words text-ink">{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
      </div>
    </div>
  );
}

/** Timeline: every report, in the order they were published, at the time they were published. */
function Timeline({ item }: { item: FeedItem }) {
  return (
    <ol aria-label="Timeline" className="timeline flex max-w-[820px] flex-col">
      {item.sources.map((source) => (
        <li key={source.url} className="relative grid grid-cols-[18px_minmax(0,1fr)] gap-x-3 pb-5 text-[15px] leading-[22px] last:pb-0">
          <span aria-hidden className={cn("timeline-dot mt-[5px] size-3 rounded-full", source.claim ? "bg-red-ink" : "bg-(--c-heat-3)")} />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[13px] leading-[18px] text-ink-3">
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

/** Technical: the CVEs a source named, one per row, each with its public record. Only when there
 * are some. */
function Technical({ item }: { item: FeedItem }) {
  const cves = item.cves ?? [];
  return (
    <Part id="event-technical" title="Technical details" icon={Hash}>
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
    </Part>
  );
}

/** One named part of the page: a heading over its content, with a quiet count beside it. */
function Part({
  id,
  title,
  aside,
  icon: Icon,
  tone = "ink",
  children,
}: {
  id: string;
  title: string;
  aside?: string;
  icon?: LucideIcon;
  /** The colour of what the part is about: done green, evidence blue, the verdict's hue, or ink. */
  tone?: "done" | "evidence" | "verdict" | "ink";
  children: ReactNode;
}) {
  return (
    <section id={`${id}-part`} aria-labelledby={id} className="scroll-mt-6" data-section={id}>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id={id} className="flex items-center gap-2.5 text-[22px] leading-7 font-bold tracking-[-0.015em] text-ink">
          {Icon && (
            <span aria-hidden className="part-mark grid size-8 flex-none place-items-center rounded-[9px] text-background" data-tone={tone}>
              <Icon className="size-[18px]" strokeWidth={2} />
            </span>
          )}
          {title}
        </h2>
        {aside && <span className="text-[14px] leading-5 text-ink-3 tabular">{aside}</span>}
      </div>
      {children}
    </section>
  );
}
