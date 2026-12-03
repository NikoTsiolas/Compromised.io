// The incident page's side column (v1 layouts, #29, D1): the organisation's record in our log,
// related incidents, a way to pass the page on, and the reports themselves. Each part shows only
// when it has something to say; on a phone the column follows the story.
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { LocalTime } from "@/components/feed/local-time";
import type { OrganisationHistory, RelatedIncident } from "@/lib/api";
import type { FeedItem } from "@/lib/feed";

const SHARED: Record<RelatedIncident["shared"]["kind"], string> = {
  product: "Also involves",
  cve: "Same flaw",
  threat_actor: "Same group",
};

export function SidePart({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-rule pt-5" data-section={id}>
      <h2 id={id} className="mb-3 text-[15px] leading-[22px] font-bold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

const row = "group flex flex-col gap-0.5 py-2.5 first:pt-0";
const headline = "text-[15px] leading-[21px] text-ink line-clamp-3 group-hover:underline group-hover:decoration-rule group-hover:underline-offset-4";

export function Record({ history }: { history: OrganisationHistory }) {
  const name = history.organisation.name;
  return (
    <SidePart id="event-record" title={`${name} in our log`}>
      <p className="text-[14px] leading-[21px] text-ink-2" data-slot="record-count">
        {history.count === 0
          ? `No other incident at ${name} in our log.`
          : `${history.count} other ${history.count === 1 ? "incident" : "incidents"} at ${name} in our log.`}
      </p>
      {history.recent.length > 0 && (
        <ul className="mt-3 flex flex-col" aria-label={`Other incidents at ${name}`}>
          {history.recent.map((r) => (
            <li key={r.id}>
              <Link href={`/events/${r.id}`} className={row}>
                <span className="text-[13px] leading-[18px] text-ink-3">
                  <LocalTime iso={r.published_at} style="day" /> · {r.event_type_label}
                </span>
                <span className={headline}>{r.headline}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SidePart>
  );
}

export function Related({ related }: { related: RelatedIncident[] }) {
  return (
    <SidePart id="event-related" title="Related incidents">
      <ul className="flex flex-col" aria-label="Related incidents">
        {related.map((r) => (
          <li key={r.id}>
            <Link href={`/events/${r.id}`} className={row}>
              <span className="text-[13px] leading-[18px] text-ink-3">
                {SHARED[r.shared.kind] ?? "Shares"} {r.shared.value} · <LocalTime iso={r.published_at} style="day" />
              </span>
              <span className={headline}>{r.headline}</span>
            </Link>
          </li>
        ))}
      </ul>
    </SidePart>
  );
}

/** Every outlet's report, each opening the publisher's own page. */
export function Reports({ item }: { item: FeedItem }) {
  const outlets = item.sources.filter((s, i) => item.sources.findIndex((x) => x.publisher === s.publisher) === i);
  return (
    <SidePart
      id="event-reports"
      title={
        <>
          Read the reports <span className="font-normal text-ink-3 tabular">{item.sources.length}</span>
        </>
      }
    >
      <ul role="group" aria-label="Evidence" className="flex flex-col">
        {outlets.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="group grid grid-cols-[minmax(0,1fr)_16px] gap-x-3 py-2.5 first:pt-0" aria-label={s.claim ? `${s.publisher} (attacker claim)` : s.publisher}>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[14px] leading-5 font-medium text-ink">
                  {s.publisher}
                  {s.claim && <span className="font-normal text-red-ink"> · attacker claim</span>}
                </span>
                <span className="line-clamp-2 text-[13px] leading-[18px] text-ink-3 group-hover:text-ink-2">{s.headline}</span>
              </span>
              <ArrowUpRight aria-hidden className="mt-0.5 size-4 text-ink-3 group-hover:text-ink" strokeWidth={1.75} />
            </a>
          </li>
        ))}
      </ul>
    </SidePart>
  );
}
