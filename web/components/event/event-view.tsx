// One incident's own page (#11; rebuilt for #23 on the owner's words, 2026-12-01: "very detailed
// and nothing overly verbose", "easy to act on and share", with "an actions menu"). It leads with
// the four answers every post gives, in the same order and plain words (lib/post.ts): what
// happened, who is affected, how sure we are (in words, then the evidence confidence with how it
// is worked out a click away), and what to do. Then the timeline of reports, each publisher's
// headline linking out; then how it happened; the technical details last. The actions (Watch,
// Share, copy a plain summary, open the sources, report a problem) hold in view beside the
// record on a desktop and sit under the headline on a phone. Every string from the API is
// rendered as React text, never as HTML.
import Link from "next/link";
import type { ReactNode } from "react";

import { IncidentActions } from "@/components/event/incident-actions";
import { LocalTime } from "@/components/feed/local-time";
import { AiLabel, TechnicalFacts } from "@/components/feed/story-parts";
import { PostPicture } from "@/components/posts/post-picture";
import { Todo } from "@/components/posts/todo";
import { Term, WithTerms } from "@/components/terms/term";
import type { FeedItem } from "@/lib/feed";
import { answer } from "@/lib/post";
import { trustTerm } from "@/lib/terms";
import { cn } from "@/lib/utils";

export function EventView({ item }: { item: FeedItem }) {
  const a = answer(item);
  const how = Boolean(item.attackVector) || Boolean(item.threatActors?.length);
  const outlets = item.sources.filter((s, i) => item.sources.findIndex((x) => x.publisher === s.publisher) === i);
  const sureTerm = a.sure ? trustTerm(a.sure.words) : undefined;

  return (
    <article aria-labelledby="event-title" className="grid grid-cols-1 gap-x-14 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div className="min-w-0 max-w-[820px]">
        <h1
          id="event-title"
          className="text-[30px] leading-[36px] font-bold tracking-[-0.025em] text-balance text-ink sm:text-[38px] sm:leading-[44px]"
        >
          {a.headline}
        </h1>
        <p className="mt-3 text-[14px] leading-5 text-ink-3" data-slot="kind">
          {[a.kind, a.who ?? a.involves].filter(Boolean).join(" · ")}
          {(a.kind || a.who || a.involves) && " · "}
          First reported <LocalTime iso={item.publishedAt} style="short" className="font-mono text-[13px]" />
          {" · "}
          {item.sources.length} {item.sources.length === 1 ? "report" : "reports"}
          {item.investigating && " · Under investigation"}
        </p>

        <div className="mt-5 lg:hidden">
          <IncidentActions item={item} eventId={Number(item.id)} compact />
        </div>

        {/* the four answers come first; the picture is beside them on a desktop, after them on a phone */}
        <div className="mt-6 border-t border-rule">
          <Part id="event-what" title="What happened">
            {a.what ? (
              <p className="text-[17px] leading-[27px] text-ink">
                {a.what.ai && <AiLabel />}
                <WithTerms text={a.what.text} />
              </p>
            ) : (
              <p className="text-[17px] leading-[27px] text-ink-2">No source has described it in more detail yet.</p>
            )}
          </Part>

          <Part id="event-who" title="Who was hit">
            {/* Only organisations a source's own words or fields say were hit (#22), each with
                those words and who published them. Never a reporter, a vendor or a mention. */}
            {item.victims?.length ? (
              <ul className="flex flex-col gap-3" aria-label="Organisations hit">
                {item.victims.map((v) => (
                  <li key={v.name} className="text-[17px] leading-[27px] text-ink">
                    <span className="font-bold">{v.name}</span>
                    {a.sure?.claimed && <span className="text-ink-2">, named by the attackers</span>}
                    <span className="mt-0.5 block text-[15px] leading-[22px] text-ink-2" data-slot="evidence">
                      {v.field ? `From ${v.publisher ?? "a source"}'s ${v.field} field: ` : `${v.publisher ?? "A source"}: `}
                      &ldquo;{v.evidence}&rdquo;
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[17px] leading-[27px] text-ink-2">
                {a.involves
                  ? `No source says an organisation was hit. The reports concern ${a.involves}.`
                  : "No source says an organisation was hit."}
              </p>
            )}
            {item.organization && (
              <Link
                href={`/everything?company=${encodeURIComponent(item.organization)}`}
                className="mt-1 inline-block text-[15px] leading-[22px] text-ink-2 underline decoration-rule underline-offset-4 hover:decoration-ink"
              >
                Everything about {item.organization}
              </Link>
            )}
          </Part>

          <Part id="event-sure" title="How sure we are">
            <div className="flex flex-col gap-2 text-[17px] leading-[27px]" role="group" aria-label="Evidence">
              {a.sure && (
                <p className={cn("font-bold", a.sure.claimed ? "text-red-ink" : "text-ink", a.sure.disputed && "line-through")}>
                  {sureTerm ? <Term term={sureTerm}>{a.sure.words}</Term> : a.sure.words}.
                </p>
              )}
              <p className="text-ink-2">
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
              {item.trust && (
                <p className="text-[15px] leading-[22px] text-ink-2">
                  {/* said whole to a screen reader: the label, the score and the outlets together */}
                  <span className="sr-only" aria-label="Trust" role="note">
                    {item.trust.label} · {item.trust.score}/100 · Sources: {item.trust.sources.join(", ")}
                  </span>
                  <span aria-hidden>
                    Evidence confidence <span className="font-mono font-bold text-ink tabular">{item.trust.score}</span>
                    <span className="font-mono text-[13px]">/100</span>
                    {" · "}
                  </span>
                  <Link href="/how-we-score" className="underline decoration-rule underline-offset-4 hover:decoration-ink">
                    How we score
                  </Link>
                </p>
              )}
            </div>
          </Part>

          <Part id="event-do" title="What to do">
            {a.todo ? (
              <Todo item={item} />
            ) : (
              <p className="text-[17px] leading-[27px] text-ink-2">No source has said yet.</p>
            )}
          </Part>

          <div className="border-b border-rule py-6 lg:hidden">
            <PostPicture item={item} caption className="aspect-[16/9] rounded-[16px]" />
          </div>

          <Part id="event-timeline" title="Timeline">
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
          </Part>

          {how && (
            // The values only: the part's own name says what they are.
            <Part id="event-how" title="How it happened">
              <div className="flex flex-col gap-1 text-[15px] leading-[22px] text-ink">
                {item.attackVector && <p>{item.attackVector}</p>}
                {item.threatActors && item.threatActors.length > 0 && (
                  // A source's attribution, as text. Never a place on the globe.
                  <p>
                    <span className="text-ink-3">Named by a source: </span>
                    {item.threatActors.join(", ")}
                  </p>
                )}
              </div>
            </Part>
          )}

          {/* only when there is something technical to say (an empty "None named" row is noise) */}
          {Boolean(item.cves?.length) && (
            <Part id="event-technical" title="Technical details" region>
              <TechnicalFacts item={item} sources={false} only="technical" className="" />
            </Part>
          )}
        </div>
      </div>

      {/* the actions, held in view beside the record on a desktop */}
      <aside className="max-lg:hidden" aria-label="Actions for this incident">
        <div className="sticky top-6 flex flex-col gap-6">
          <IncidentActions item={item} eventId={Number(item.id)} />
          <PostPicture item={item} morph eager caption className="aspect-[4/3] rounded-[16px]" />
        </div>
      </aside>
    </article>
  );
}

/** One part of the record: its name at the left from 768px, above it on phones. */
function Part({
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
      className="grid scroll-mt-6 gap-x-10 gap-y-3 border-b border-rule py-6 md:grid-cols-[180px_minmax(0,1fr)]"
    >
      <h2 id={id} className="text-[15px] leading-[22px] font-bold text-ink">
        {title}
      </h2>
      <div className="min-w-0 max-w-[68ch]">{children}</div>
    </Tag>
  );
}
