// A list of events as the incident log's cards (#19: one card family for the first page, search
// results, lookup results and the event page), with an empty state and a link to the next page.
import Link from "next/link";

import { ArrivalItem } from "@/components/bencho-pro/text-fade/arrival-fade";
import { IncidentCard } from "@/components/log/incident-card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import type { FeedItem } from "@/lib/feed";

export function FeedList({
  items,
  now,
  empty,
  more,
}: {
  items: FeedItem[];
  now?: Date;
  /** Shown instead of the list when there are no items; nothing is shown when omitted. */
  empty?: { title: string; description: string };
  /** The next page, when there is one. */
  more?: { href: string; label: string };
}) {
  return (
    <>
      {items.length === 0 ? (
        empty && <FeedEmpty {...empty} />
      ) : (
        // At the incident log's centre-column width, so a result is a post, not a screen.
        <ol className="mt-6 flex max-w-[880px] flex-col gap-12">
          {items.map((item) => (
            <ArrivalItem key={item.id} id={item.id}>
              <IncidentCard item={item} now={now} />
            </ArrivalItem>
          ))}
        </ol>
      )}
      {more && (
        <div className="mt-10 border-t border-rule pt-4">
          <Link
            href={more.href}
            className="text-sm font-medium text-ink underline decoration-1 underline-offset-4"
          >
            {more.label}
          </Link>
        </div>
      )}
    </>
  );
}

function FeedEmpty({ title, description }: { title: string; description: string }) {
  return (
    <Empty className="items-start rounded-none border-0 px-0 py-12 text-left md:py-16">
      <EmptyHeader className="items-start text-left">
        <EmptyTitle className="text-lg font-bold tracking-[-0.01em] text-ink">
          {title}
        </EmptyTitle>
        <EmptyDescription className="max-w-[52ch] text-[0.9375rem] leading-[1.375rem] text-ink-2">
          {description}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
