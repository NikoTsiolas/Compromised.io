// My services (#23, on #24's accounts): signed in, the curated feed (incidents involving the
// reader's services, from GET /v1/account/feed) with the account below it; signed out, the
// services this browser watches (components/services/my-services-view.tsx) and a calm prompt
// to sign in. Everything here is about one reader, so it is rendered at request time (reading
// the session cookie inside Suspense) and never cached.
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { AccountView, type EmailPrefs, type ProgressService } from "@/components/account/account-view";
import { FeedRowsSkeleton } from "@/components/bencho-pro/home-skeleton";
import { MyServicesView } from "@/components/services/my-services-view";
import { AppShell } from "@/components/shell/app-shell";
import { accountApi, currentSession, type Account, type Service, type SessionRow } from "@/lib/account";
import { getCatalogNames, listEvents, type EventPage } from "@/lib/api";
import { DEFAULT_TAB, toFeedItem, type FeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";

export const metadata: Metadata = {
  title: "My services · Compromised",
  robots: { index: false },
};

export default function MyServices({ searchParams }: PageProps<"/my-services">) {
  return (
    <AppShell current="my-services">
      <Suspense fallback={<FeedRowsSkeleton count={1} />}>
        <Mine searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function Mine({ searchParams }: Pick<PageProps<"/my-services">, "searchParams">) {
  await connection();
  const params = await searchParams;
  const session = await currentSession();
  const me = session ? await accountApi("/v1/account", { session }).catch(() => null) : null;
  if (!me || me.status !== 200) return <SignedOut />;

  const account = me.body as Account;
  const cursor = typeof params.cursor === "string" ? params.cursor : null;
  const [services, feed, sessions, names, progress] = await Promise.all([
    accountApi("/v1/account/services", { session }),
    accountApi(`/v1/account/feed${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, { session }),
    accountApi("/v1/account/sessions", { session }),
    getCatalogNames().catch(() => ({ names: [] })),
    accountApi("/v1/account/progress", { session }).catch(() => null),
  ]);
  const email = await accountApi("/v1/account/email", { session }).catch(() => null);
  const page = feed.status === 200 ? (feed.body as EventPage) : { events: [], next_cursor: null };
  return (
    <AccountView
      account={account}
      services={(services.body as { services: Service[] } | null)?.services ?? []}
      items={page.events.map(toFeedItem).map(withLogo)}
      nextCursor={page.next_cursor}
      sessions={(sessions.body as { sessions: SessionRow[] } | null)?.sessions ?? []}
      suggestions={names.names.map((n) => n.name)}
      problem={typeof params.error === "string" ? params.error : null}
      firstVisit={Boolean(params.new)}
      email={email?.status === 200 ? (email.body as EmailPrefs) : null}
      progress={progress?.status === 200 ? (progress.body as { services: ProgressService[] }).services : []}
    />
  );
}

async function SignedOut() {
  let items: FeedItem[];
  try {
    items = (await listEvents(DEFAULT_TAB, undefined, 100)).events.map(toFeedItem).map(withLogo);
  } catch {
    items = [];
  }
  return <MyServicesView items={items} />;
}
