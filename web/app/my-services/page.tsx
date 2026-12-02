// My services (#23): the incidents touching the services this reader watches
// (components/services/my-services-view.tsx). Every incident is loaded on the server and the
// reader's browser keeps the ones its list names: the list never leaves the browser.
import { connection } from "next/server";
import { Suspense } from "react";

import { FeedRowsSkeleton } from "@/components/bencho-pro/home-skeleton";
import { MyServicesView } from "@/components/services/my-services-view";
import { AppShell } from "@/components/shell/app-shell";
import { listEvents } from "@/lib/api";
import { DEFAULT_TAB, toFeedItem, type FeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";

export const metadata = { title: "My services · Compromised" };

export default function MyServices() {
  return (
    <AppShell current="my-services">
      <Suspense fallback={<FeedRowsSkeleton count={1} />}>
        <Mine />
      </Suspense>
    </AppShell>
  );
}

async function Mine() {
  await connection();
  let items: FeedItem[];
  try {
    items = (await listEvents(DEFAULT_TAB, undefined, 100)).events.map(toFeedItem).map(withLogo);
  } catch {
    items = [];
  }
  return <MyServicesView items={items} />;
}
