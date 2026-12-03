// One event's own page (#11) at /events/<id>. The id is the API's event id, stable as sources
// join the event. Proxy (proxy.ts) answers unknown ids with a 404 and the ids of events deleted by
// regrouping with a 308 before this page renders; the checks below cover the rare case where
// that changes between the two requests. Next.js 16 runs with cacheComponents, so the data
// sits inside <Suspense>. Everything from the API is rendered as React text, never as HTML.
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { after } from "next/server";
import { Suspense, ViewTransition } from "react";

import { EventSkeleton } from "@/components/event/event-skeleton";
import { EventView } from "@/components/event/event-view";
import { IngestionIndicator } from "@/components/ingestion-status";
import { AppShell } from "@/components/shell/app-shell";
import { accountApi, currentSession, type Account, type Service } from "@/lib/account";
import { getEvent, type EventDetail } from "@/lib/api";
import { describeEvent, eventPath } from "@/lib/event";
import { toFeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";

export async function generateMetadata({
  params,
}: PageProps<"/events/[id]">): Promise<Metadata> {
  const { id } = await params;
  let event: EventDetail | null;
  try {
    event = await getEvent(id);
  } catch {
    return { title: "Compromised" };
  }
  if (!event) return { title: "Incident not found · Compromised", robots: { index: false } };

  // Plain stored text only. No image: a publisher's photo is theirs to show beside their own
  // story, not ours to put on a share card.
  const description = describeEvent(event);
  // Named for the incident, as its page's heading is (#19); the publishers' headlines are its reports.
  return {
    title: `${event.title} · Compromised`,
    description,
    // Events outside every feed tab (commentary, out-of-scope advisories) keep their page but
    // stay out of search results, as they stay out of the feed.
    robots: event.tabs.length === 0 ? { index: false } : undefined,
    openGraph: {
      type: "article",
      siteName: "Compromised",
      title: event.title,
      description,
      publishedTime: event.published_at,
    },
    twitter: { card: "summary", title: event.title, description },
  };
}

export default function EventPage({ params, searchParams }: PageProps<"/events/[id]">) {
  return (
    <AppShell
      current={undefined}
      status={
        <Suspense fallback={null}>
          <IngestionIndicator />
        </Suspense>
      }
    >
      <div>
        {/* The skeleton fades out as the event fades in (a Suspense reveal), as on the feed. */}
        <Suspense
          fallback={
            <ViewTransition exit="auto" default="none">
              <EventSkeleton />
            </ViewTransition>
          }
        >
          <ViewTransition enter="auto" default="none">
            <EventContent params={params} searchParams={searchParams} />
          </ViewTransition>
        </Suspense>
      </div>
    </AppShell>
  );
}

async function EventContent({
  params,
}: {
  params: PageProps<"/events/[id]">["params"];
  searchParams: PageProps<"/events/[id]">["searchParams"];
}) {
  const { id } = await params;
  const session = await currentSession();
  let event: EventDetail | null;
  try {
    // A signed-in reader's copy carries their reactions and ticked steps (never cached by the API).
    event = (session && (await readersCopy(id, session))) || (await getEvent(id));
  } catch {
    return (
      <p className="py-12 text-[0.9375rem] text-ink-2">
        This event could not be loaded. Please try again in a minute.
      </p>
    );
  }
  if (!event) notFound();
  if (String(event.id) !== id) permanentRedirect(eventPath(event.id));
  await countView(event.id);
  const [services, me] = session ? await Promise.all([yourServices(session), signedIn(session)]) : [null, null];
  return (
    <EventView
      item={withLogo(toFeedItem(event))}
      detail={event}
      reader={{ services, csrf: me?.csrf ?? null, displayName: me?.displayName ?? null }}
    />
  );
}

/** The event as the signed-in reader sees it, or null to fall back to the shared copy. */
async function readersCopy(id: string, session: string): Promise<EventDetail | null> {
  if (!/^\d{1,12}$/.test(id)) return null;
  const answer = await accountApi(`/v1/events/${id}`, { session }).catch(() => null);
  return answer?.status === 200 ? (answer.body as EventDetail) : null;
}

/** One real view per page render (docs/api-incident-substance.md, section 6), sent after the
 * page is answered. A router prefetch is not a view; the API leaves out bots and repeats. */
async function countView(id: number) {
  const h = await headers();
  if (h.get("next-router-prefetch") || /prefetch/i.test(h.get("sec-purpose") ?? h.get("purpose") ?? "")) return;
  const agent = (h.get("user-agent") ?? "").slice(0, 512);
  const reader = process.env.VERCEL === "1" ? h.get("x-real-ip") : null;
  after(() => accountApi(`/v1/events/${id}/view`, { method: "POST", body: { agent }, reader }).catch(() => null));
}

/** The forgery token a signed-in reader's changes carry, and their display name; null when the
 * session is not valid. */
async function signedIn(session: string): Promise<{ csrf: string; displayName: string | null } | null> {
  const answer = await accountApi("/v1/account", { session }).catch(() => null);
  if (answer?.status !== 200) return null;
  const me = answer.body as Account & { display_name?: string | null };
  return { csrf: me.csrf_token, displayName: me.display_name ?? null };
}

/** The signed-in reader's services, as names and catalog keys, for "Are you affected?"; null when
 * they cannot be read (the section then checks this browser's watch list). */
async function yourServices(session: string): Promise<string[] | null> {
  const answer = await accountApi("/v1/account/services", { session }).catch(() => null);
  if (answer?.status !== 200) return null;
  return (answer.body as { services: Service[] }).services.flatMap((s) => (s.key ? [s.name, s.key] : [s.name]));
}
