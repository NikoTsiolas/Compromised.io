// A shared link (v1 layouts, #29, mock F; the owner, 2026-12-02: a shared link shows the summary,
// the to-do, the way to the article, and who shared it by default, with an option to share
// anonymously). /s/<token> reads GET /v1/shares/{token}: who shared it (or no one), the incident,
// its verdict, its steps and its reports. Nothing about the person opening it is sent anywhere,
// and the page is kept out of search results. The mock's personal note is not in the API, so
// there is none. Ticks are kept in the opener's browser, as on the incident page.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { primary } from "@/components/log/controls";
import { Steps } from "@/components/incident/steps";
import { Verdict } from "@/components/incident/verdict";
import { LocalTime } from "@/components/feed/local-time";
import { PostPicture } from "@/components/posts/post-picture";
import { getEvent } from "@/lib/api";
import { toFeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";
import { utcDay } from "@/lib/time";
import { SidePart } from "@/components/incident/side";
import { AppShell } from "@/components/shell/app-shell";
import type { Guidance, Verdict as VerdictData } from "@/lib/api";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

type Share = {
  shared_by: string | null;
  expires_at: string;
  incident: {
    id: number;
    headline: string;
    published_at: string;
    summary: string | null;
    plain_summary?: string | null;
    date_kind?: "listed" | "reported";
    event_type: string | null;
    event_type_label: string | null;
    organisation: string | null;
  };
  verdict: VerdictData | null;
  guidance: Guidance | null;
  sources: { publisher: string; url: string; headline: string }[];
};

export const metadata: Metadata = { title: "Shared with you · Compromised", robots: { index: false } };

async function getShare(token: string): Promise<Share | null> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  const headers: Record<string, string> = {};
  if (process.env.WEB_SERVER_TOKEN) headers["x-compromised-web"] = process.env.WEB_SERVER_TOKEN;
  const response = await fetch(new URL(`/v1/shares/${token}`, API_URL), { cache: "no-store", headers });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`share request failed: HTTP ${response.status}`);
  return response.json();
}

export default function SharedPage({ params }: PageProps<"/s/[token]">) {
  return (
    <AppShell>
      <Suspense fallback={<p className="py-12 text-[0.9375rem] text-ink-3">Loading…</p>}>
        <Shared params={params} />
      </Suspense>
    </AppShell>
  );
}

async function Shared({ params }: Pick<PageProps<"/s/[token]">, "params">) {
  await connection();
  const { token } = await params;
  let share: Share | null;
  try {
    share = await getShare(token);
  } catch {
    return <p className="py-12 text-[0.9375rem] text-ink-2">This link could not be opened. Please try again in a minute.</p>;
  }
  if (!share) notFound();
  const { incident, verdict, guidance, sources } = share;
  // the incident itself, public, for its picture and how sure it is (the share carries neither)
  const event = await getEvent(String(incident.id)).catch(() => null);
  const item = event ? withLogo(toFeedItem(event)) : null;
  const outlets = sources.filter((s, i) => sources.findIndex((x) => x.publisher === s.publisher) === i);
  return (
    <article aria-labelledby="shared-title" className="flex flex-col">
      <p className="border-b border-rule pb-4 text-[0.9375rem] leading-[1.375rem] text-ink-2" data-slot="shared-by">
        {share.shared_by ? (
          <>
            Shared with you by <span className="font-bold text-ink">{share.shared_by}</span>
          </>
        ) : (
          "Shared with you"
        )}
        <span className="block text-[0.875rem] leading-5 text-ink-3">
          Compromised is a plain-language log of security incidents at companies people use: what happened, how sure it is, and what to do.
        </span>
      </p>
      <div className="mt-8 grid grid-cols-1 gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className="flex min-w-0 max-w-[760px] flex-col gap-10">
          {/* the incident's picture, its photo or its designed tile (round 4 audit) */}
          {item && <PostPicture item={item} caption whole className="aspect-[16/9] max-w-[640px] rounded-[16px] [--logo-area:30cqw] [--logo-icon:24cqw]" />}
          <header>
            <h1 id="shared-title" className="text-[1.75rem] leading-[2.125rem] font-semibold tracking-[-0.02em] text-balance text-ink sm:text-[2.125rem] sm:leading-[2.5rem]">
              {incident.headline}
            </h1>
            <p className="mt-2 text-[0.875rem] leading-5 text-ink-3" data-slot="shared-meta">
              {[incident.organisation, incident.event_type_label].filter(Boolean).join(" · ")}
              {incident.organisation || incident.event_type_label ? " · " : ""}
              {incident.date_kind === "listed" ? (
                <>Added to CISA&rsquo;s list on {utcDay(incident.published_at)}</>
              ) : (
                <>
                  First reported <LocalTime iso={incident.published_at} style="day" />
                </>
              )}
            </p>
            {item?.trust && (
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[0.875rem] leading-5 text-ink-2" data-slot="shared-sure">
                <span aria-hidden className="size-2.5 rounded-[3px] bg-[var(--c-evidence,#000000)]" />
                <span>
                  How sure: <span className="font-medium text-ink">{item.trust.label}</span>, {item.trust.score} of 100
                </span>
              </p>
            )}
            {incident.summary ? (
              <p className="mt-4 text-[1.0625rem] leading-[1.6875rem] text-ink" data-slot="shared-what">
                <span className="mr-1.5 text-[0.8125rem] text-ink-3">AI summary</span>
                {incident.summary}
              </p>
            ) : (
              incident.plain_summary && (
                <p className="mt-4 text-[1.0625rem] leading-[1.6875rem] text-ink" data-slot="shared-what">
                  {incident.plain_summary}
                </p>
              )
            )}
          </header>
          {verdict && (
            <section aria-label="Verdict" className="verdict border-t-[3px] border-b border-b-rule py-6" data-slot="verdict" data-level={verdict.level}>
              <Verdict verdict={verdict} customersOf={incident.organisation} />
            </section>
          )}
          <section aria-labelledby="shared-do" data-section="event-do">
            <h2 id="shared-do" className="mb-4 text-[1.375rem] leading-7 font-semibold tracking-[-0.015em] text-ink">
              What to do
            </h2>
            <Steps event={incident.id} guidance={guidance} advice={null} progress={null} csrf={null} />
          </section>
          <details className="text-[0.875rem] leading-[1.3125rem] text-ink-2" data-slot="verdict-meaning">
                <summary className="cursor-pointer text-ink-3 hover:text-ink">What the verdicts mean</summary>
                <dl className="mt-2 grid grid-cols-[150px_minmax(0,1fr)] gap-x-3 gap-y-1.5">
                  <dt className="font-medium text-ink">Act now</dt>
                  <dd>Something customers should do today, such as change a password.</dd>
                  <dt className="font-medium text-ink">Worth checking</dt>
                  <dd>It may touch customers; a quick check settles it.</dd>
                  <dt className="font-medium text-ink">Not enough known yet</dt>
                  <dd>Too early to say; it changes as reports come in.</dd>
                  <dt className="font-medium text-ink">No action needed</dt>
                  <dd>Reported, but nothing for customers to do.</dd>
                </dl>
              </details>
          <p>
            <Link href={`/events/${incident.id}`} className="text-[0.9375rem] leading-6 text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
              The full incident: what happened, how sure it is and the timeline
            </Link>
          </p>
        </div>
        <aside aria-label="About this link" className="flex min-w-0 flex-col gap-10">
          <section aria-labelledby="new-here" className="border-t border-rule pt-5 lg:border-t-0 lg:pt-0" data-slot="new-here">
            <h2 id="new-here" className="text-[1.0625rem] leading-6 font-semibold text-ink">
              Compromised tells you when a company you use has an incident, how sure that is, and what to do.
            </h2>
            <p className="mt-2 text-[0.875rem] leading-[1.3125rem] text-ink-2">Pick the services you use and see their incidents first. No account needed.</p>
            <Link href="/services" className={`${primary} mt-4`}>
              Choose your services
            </Link>
          </section>
          <SidePart id="shared-reports" title={`Read the reports ${sources.length}`}>
            <ul role="group" aria-label="Evidence" className="flex flex-col">
              {outlets.map((s) => (
                <li key={s.url} className="py-2 first:pt-0">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="group flex flex-col gap-0.5">
                    <span className="text-[0.875rem] leading-5 font-medium text-ink group-hover:underline">{s.publisher}</span>
                    <span className="line-clamp-2 text-[0.8125rem] leading-[1.125rem] text-ink-3">{s.headline}</span>
                  </a>
                </li>
              ))}
            </ul>
          </SidePart>
          <p className="text-[0.8125rem] leading-[1.125rem] text-ink-3">
            This link works until <LocalTime iso={share.expires_at} style="day" />.
          </p>
        </aside>
      </div>
    </article>
  );
}
