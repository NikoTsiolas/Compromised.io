// A page of posts (#23): Everything and each theme. A title, one line saying what the page holds,
// then the posts as cards in as many columns as the screen holds (one on a phone, up to four on a
// wide desktop), newest first or as ranked. The cards are the first page's, so a post looks the
// same wherever it is met.
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

import { PostCard } from "@/components/posts/home-posts";
import type { FeedItem } from "@/lib/feed";

export function PostGrid({
  title,
  purpose,
  items,
  now,
  empty,
  lead = false,
  children,
}: {
  title: string;
  purpose: string;
  items: FeedItem[];
  now?: Date;
  /** What to say when there is nothing to show. */
  empty: ReactNode;
  /** Anything between the heading and the posts (a chip that clears a filter). */
  children?: ReactNode;
  /** The first post leads at twice the width, so the grid is not a wall of equal cards. */
  lead?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <h1 className="text-[1.875rem] leading-[2.25rem] font-bold tracking-[-0.025em] text-ink sm:text-[2.375rem] sm:leading-[2.75rem]">
        {title}
      </h1>
      <p className="mt-2 max-w-[64ch] text-[1rem] leading-6 text-ink-2">{purpose}</p>
      {children}
      {items.length === 0 ? (
        <div className="mt-10 max-w-[56ch] text-[1rem] leading-6 text-ink-2">{empty}</div>
      ) : (
        <ul aria-label={title} className="mt-10 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {items.map((item, i) => (
            <li key={item.id} className={cn("flex min-w-0", lead && i === 0 && "sm:col-span-2")} data-lead={(lead && i === 0) || undefined}>
              <PostCard item={item} now={now} scope="grid" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
