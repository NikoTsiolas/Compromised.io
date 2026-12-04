"use client";

// My services, signed out (#23): the incidents touching the services this browser watches (the
// list Watch keeps, lib/watchlist.ts), and a quiet offer to sign in so the list follows the
// reader. A watched vendor includes its products ("Microsoft" keeps Windows), as the lookup
// does. Signed in, components/account/account-view.tsx shows the account's list instead.
import Link from "next/link";

import { command, primary } from "@/components/log/controls";
import { PostCard } from "@/components/posts/home-posts";
import type { FeedItem } from "@/lib/feed";
import { unwatch, useWatchlist, watchesSubject } from "@/lib/watchlist";

export function MyServicesView({ items, now }: { items: FeedItem[]; now?: Date }) {
  const list = useWatchlist();
  if (list.length === 0) {
    // The same words and the one action Home's prompt gives (the desktop audit: this page was
    // half empty, and its instruction disagreed with Home's), then the newest incidents, so the
    // page is never a blank.
    return (
      <div className="flex flex-col" data-slot="my-services-empty">
        <h1 className="text-[1.875rem] leading-[2.25rem] font-semibold tracking-[-0.025em] text-ink sm:text-[2.375rem] sm:leading-[2.75rem]">My services</h1>
        <p className="mt-2 max-w-[64ch] text-[1rem] leading-6 text-ink-2">
          See the apps and shops you use first. Pick them in about 20 seconds; they are kept in this browser, no account needed.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/services" className={primary}>
            Choose your services
          </Link>
          <Link href="/sign-in" className={command}>
            Sign in to keep them on every device
          </Link>
        </div>
        <p className="mt-3 text-[0.875rem] leading-5 text-ink-3">
          Or{" "}
          <Link href="/lookup" className="text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink">
            Check the services you use
          </Link>{" "}
          against our log without choosing them.
        </p>
        {items.length > 0 && (
          <section aria-labelledby="newest-title" className="mt-12 border-t border-rule pt-8">
            <h2 id="newest-title" className="text-[1.375rem] leading-7 font-semibold tracking-[-0.015em] text-ink">
              Meanwhile, the newest incidents
            </h2>
            <ul aria-label="Newest incidents" className="mt-6 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-3">
              {items.slice(0, 6).map((item, i) => (
                <li key={item.id} className="flex min-w-0">
                  <PostCard item={item} now={now} scope="newest" eager={i < 3} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    );
  }
  const shown = items.filter((i) => watchesSubject(list, { organization: i.organization, vendor: i.vendor }));
  return (
    <div className="flex flex-col">
      <h1 className="text-[1.875rem] leading-[2.25rem] font-semibold tracking-[-0.025em] text-ink sm:text-[2.375rem] sm:leading-[2.75rem]">
        My services
      </h1>
      <p className="mt-2 max-w-[64ch] text-[1rem] leading-6 text-ink-2">
        Incidents touching the services you watch, newest first. Kept in this browser:{" "}
        <Link href="/sign-in" className="text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
          sign in
        </Link>{" "}
        to keep the list on every device.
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
        <li>
          <Link href="/services" className={command}>
            Choose from the list
          </Link>
        </li>
      </ul>
      {shown.length === 0 ? (
        <p className="mt-10 max-w-[56ch] text-[1rem] leading-6 text-ink-2">
          Nothing about the services you watch yet. They will show here when a source reports one.
        </p>
      ) : (
        <ul aria-label="Incidents you watch" className="mt-10 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((item, i) => (
            <li key={item.id} className="flex min-w-0">
              <PostCard item={item} now={now} scope="mine" eager={i < 3} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
