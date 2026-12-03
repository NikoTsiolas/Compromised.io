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
import { Verdict, VerdictMeaning } from "@/components/incident/verdict";
import { AiLabel } from "@/components/feed/story-parts";
import { LocalTime } from "@/components/feed/local-time";
import { SidePart } from "@/components/incident/side";
import { PostPicture } from "@/components/posts/post-picture";
import { AppShell } from "@/components/shell/app-shell";
import { getEvent, type Guidance, type Verdict as VerdictData } from "@/lib/api";
import { toFeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";
import { answer } from "@/lib/post";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

type Share = {
  shared_by: string | null;
  expires_at: string;
  incident: {
    id: number;
    headline: string;
    published_at: string;
    summary: string | null;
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
      <Suspense fallback={<p className="py-12 text-[15px] text-ink-3">Loading…</p>}>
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
    return <p className="py-12 text-[15px] text-ink-2">This link could not be opened. Please try again in a minute.</p>;
  }
  if (!share) notFound();
  const { incident, verdict, guidance, sources } = share;
  // The incident itself, for its picture and what happened (the share answer carries neither
  // a picture nor the reports' own words). Without it the page still says everything else.
  const detail = await getEvent(String(incident.id)).catch(() => null);
  const item = detail ? withLogo(toFeedItem(detail)) : null;
  const what = item
    ? answer(item).what
    : incident.summary
      ? { text: incident.summary, ai: true }
      : null;
  const outlets = sources.filter((s, i) => sources.findIndex((x) => x.publisher === s.publisher) === i);
  return (
    <article aria-labelledby="shared-title" className="flex flex-col">
      <div className="flex flex-col gap-1 border-b border-rule pb-4">
        <p className="text-[15px] leading-[22px] text-ink-2" data-slot="shared-by">
          {share.shared_by ? (
            <>
              Shared with you by <span className="font-bold text-ink">{share.shared_by}</span>
            </>
          ) : (
            "Shared with you"
          )}
        </p>
        {/* who is speaking, before anything else (round 1 phone audit: Dana's "is this a scam
            page?" was answered only at the foot) */}
        <p className="text-[14px] leading-5 text-ink-3" data-slot="what-compromised-is">
          Compromised is a free site that follows reported security incidents at companies and says what their customers can do. This page asks you for nothing.
        </p>
      </div>
      <div className="mt-8 grid grid-cols-1 gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className="flex min-w-0 max-w-[760px] flex-col gap-10">
          <header className="grid grid-cols-[minmax(0,1fr)_96px] gap-x-4 gap-y-4 sm:grid-cols-[minmax(0,1fr)_200px] sm:gap-x-8">
            <div className="flex min-w-0 flex-col">
              <h1 id="shared-title" className="text-[26px] leading-[32px] font-bold tracking-[-0.02em] text-balance text-ink sm:text-[34px] sm:leading-[40px]">
                {incident.headline}
              </h1>
              <p className="mt-2 text-[14px] leading-5 text-ink-3">
                {[incident.organisation, incident.event_type_label].filter(Boolean).join(" · ")}
                {incident.organisation || incident.event_type_label ? " · " : ""}
                First reported <LocalTime iso={incident.published_at} style="day" />
              </p>
            </div>
            {item ? (
              <PostPicture item={item} size="small" className="aspect-[4/3] self-start rounded-[12px] sm:aspect-[16/10] sm:rounded-[16px]" />
            ) : (
              <span aria-hidden />
            )}
            {what && (
              <section aria-labelledby="shared-what" className="col-span-2" data-slot="shared-what">
                <h2 id="shared-what" className="text-[15px] leading-[22px] font-bold text-ink">
                  What happened
                </h2>
                <p className="mt-1 text-[17px] leading-[27px] text-ink-2">
                  {what.ai && <AiLabel />}
                  {what.text}
                </p>
              </section>
            )}
          </header>
          {verdict && (
            <section aria-label="Verdict" className="verdict border-t-[3px] border-b border-b-rule py-6" data-slot="verdict" data-level={verdict.level}>
              <Verdict verdict={verdict} customersOf={incident.organisation} />
              <div className="mt-2">
                <VerdictMeaning level={verdict.level} />
              </div>
            </section>
          )}
          <section aria-labelledby="shared-do" data-section="event-do">
            <h2 id="shared-do" className="mb-4 text-[22px] leading-7 font-bold tracking-[-0.015em] text-ink">
              What to do
            </h2>
            <Steps event={incident.id} guidance={guidance} advice={null} progress={null} csrf={null} />
          </section>
          <p>
            <Link href={`/events/${incident.id}`} className="text-[15px] leading-6 text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
              The full incident: what happened, how sure it is and the timeline
            </Link>
          </p>
        </div>
        <aside aria-label="About this link" className="flex min-w-0 flex-col gap-10">
          <section aria-labelledby="new-here" className="border-t border-rule pt-5 lg:border-t-0 lg:pt-0" data-slot="new-here">
            <h2 id="new-here" className="text-[17px] leading-6 font-bold text-ink">
              Compromised tells you when a company you use has an incident, how sure that is, and what to do.
            </h2>
            <p className="mt-2 text-[14px] leading-[21px] text-ink-2">Pick the services you use and see their incidents first. No account needed.</p>
            <Link href="/services" className={`${primary} mt-4`}>
              Choose your services
            </Link>
          </section>
          <SidePart id="shared-reports" title={`Read the reports ${sources.length}`}>
            <ul role="group" aria-label="Evidence" className="flex flex-col">
              {outlets.map((s) => (
                <li key={s.url} className="py-2 first:pt-0">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="group flex flex-col gap-0.5">
                    <span className="text-[14px] leading-5 font-medium text-ink group-hover:underline">{s.publisher}</span>
                    <span className="line-clamp-2 text-[13px] leading-[18px] text-ink-3">{s.headline}</span>
                  </a>
                </li>
              ))}
            </ul>
          </SidePart>
          <p className="text-[13px] leading-[18px] text-ink-3">
            This link works until <LocalTime iso={share.expires_at} style="day" />.
          </p>
        </aside>
      </div>
    </article>
  );
}
