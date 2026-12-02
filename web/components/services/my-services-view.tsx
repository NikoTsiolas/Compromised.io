"use client";

// My services (#23): the incidents touching the services this reader watches. Until accounts
// exist (#24, on another branch) the list is the one Watch keeps in this browser
// (lib/watchlist.ts); when it is empty the page says what it will do and how to start. A watched
// vendor includes its products ("Microsoft" keeps Windows), as the lookup does. When accounts
// land, the list comes from the account instead and this view stays as it is.
import Link from "next/link";

import { command } from "@/components/log/controls";
import { PostCard } from "@/components/posts/home-posts";
import { CalmPage } from "@/components/shell/calm-page";
import type { FeedItem } from "@/lib/feed";
import { unwatch, useWatchlist, watchesSubject } from "@/lib/watchlist";

export function MyServicesView({ items, now }: { items: FeedItem[]; now?: Date }) {
  const list = useWatchlist();
  if (list.length === 0) {
    return (
      <CalmPage
        title="My services"
        action={
          <>
            <Link href="/lookup" className={command}>
              Check the services you use
            </Link>
            <Link href="/account" className={command}>
              Sign in
            </Link>
          </>
        }
      >
        <p>
          Choose the apps, shops and services you use, and this page shows only the incidents that
          touch them.
        </p>
        <p>
          Press Watch on any incident to add its organisation here. The list is kept in this browser
          until accounts arrive; signing in is coming soon.
        </p>
      </CalmPage>
    );
  }
  const shown = items.filter((i) => watchesSubject(list, { organization: i.organization, vendor: i.vendor }));
  return (
    <div className="flex flex-col">
      <h1 className="text-[30px] leading-[36px] font-bold tracking-[-0.025em] text-ink sm:text-[38px] sm:leading-[44px]">
        My services
      </h1>
      <p className="mt-2 max-w-[64ch] text-[16px] leading-6 text-ink-2">
        Incidents touching the services you watch, newest first. Kept in this browser until accounts
        arrive.
      </p>
      <ul aria-label="Services you watch" className="mt-5 flex flex-wrap gap-2">
        {list.map((name) => (
          <li key={name}>
            <button type="button" onClick={() => unwatch(name)} className={command}>
              {name}
              <span aria-hidden className="text-ink-3">×</span>
              <span className="sr-only">: stop watching</span>
            </button>
          </li>
        ))}
      </ul>
      {shown.length === 0 ? (
        <p className="mt-10 max-w-[56ch] text-[16px] leading-6 text-ink-2">
          Nothing about the services you watch yet. They will show here when a source reports one.
        </p>
      ) : (
        <ul aria-label="Incidents you watch" className="mt-10 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((item) => (
            <li key={item.id} className="flex min-w-0">
              <PostCard item={item} now={now} scope="mine" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
