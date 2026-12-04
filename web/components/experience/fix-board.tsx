"use client";
// "Fix these today" on Home (the home rebuild, 2026-12-03; set in two ruled columns after The New
// Yorker's lists): the incidents with no picture that ask
// customers to do something, mostly an update to software people use every day (Chrome, Apple's
// systems, Office, WordPress). Set in type as a board, not as tiles: the product's real logo, its
// name large, one plain line and its one action. Marking one done strikes its name and stamps it
// "Handled"; when every one is done the board says so (the owner: "fun" through finishing things,
// "like a handled stamp on a tile", never scores). Ticks are kept in this browser, and as a
// response on the account when signed in.
import { Check } from "lucide-react";
import Link from "next/link";

import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { useAct } from "@/components/experience/act";
import { RollingNumber } from "@/components/experience/rolling-number";
import { SectionHead } from "@/components/experience/section-head";
import { aboutOf, ActionButton, titleOf, VerdictWord } from "@/components/experience/tile";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import type { FeedItem } from "@/lib/feed";
import { cn } from "@/lib/utils";

export function FixBoard({ items }: { items: FeedItem[] }) {
  const act = useAct();
  const done = items.filter((i) => act.handled.includes(i.id)).length;
  const clear = done === items.length;
  return (
    <section aria-labelledby="fix-title" data-slot="fix-board" data-clear={clear || undefined}>
      <SectionHead
        id="fix-title"
        title="Fix these today"
        line="Updates and checks for software lots of people use. Mark each one once you have done it, or if you do not use it."
        count={
          <span className="inline-flex items-baseline gap-1.5 text-ink" data-slot="fix-count" data-done={done}>
            <RollingNumber value={done} /> of {items.length} done{clear ? ". Board clear." : ""}
          </span>
        }
      />
      <ol className="grid lg:grid-cols-2 lg:gap-x-12">
        {items.map((item) => (
          <FixRow key={item.id} item={item} />
        ))}
      </ol>
    </section>
  );
}

function FixRow({ item }: { item: FeedItem }) {
  const act = useAct();
  const done = act.handled.includes(item.id);
  const name = item.logo?.title && item.products?.length ? item.products[0] : aboutOf(item);
  return (
    <li className="fix-row hst-tile relative grid overflow-hidden grid-cols-[auto_minmax(0,1fr)] items-start gap-x-5 gap-y-3 border-b border-rule py-6 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center" data-slot="fix-row" data-handled={done || undefined}>
      {/* the real logo (the maker's when the product has none), or nothing at all: the words then
          start at the row's edge, never beside a hole or an invented letter disc */}
      {item.logo && <CompanyAvatar noLetter organization={item.logo.title} logo={item.logo} size="lg" />}
      <div className={cn("min-w-0", !item.logo && "col-span-2 sm:col-span-2 sm:col-start-1")}>
        <p className="serif fix-name text-[1.5rem] leading-[1.1] text-ink sm:text-[1.75rem]">{name}</p>
        <p className="mt-1.5 line-clamp-2 text-[0.9375rem] leading-[1.375rem] text-ink-2">
          <Link href={`/events/${item.id}`} className="hover:text-ink hover:underline hover:underline-offset-4">
            {titleOf(item).text}
          </Link>
        </p>
        {item.verdict && <VerdictWord level={item.verdict.level} className="mt-2" />}
      </div>
      <div className="col-start-2 flex items-center gap-2 sm:col-start-3 sm:row-start-1">
        {!done && <ActionButton item={item} />}
        <button
          type="button"
          onClick={() => act.mark(item, !done)}
          aria-pressed={done}
          aria-label={done ? `${name}: marked done. Undo` : `Mark ${name} done`}
          className={cn(
            "inline-flex h-10 items-center gap-1.5 rounded-[2px] px-4 text-[0.875rem] font-bold active:scale-[0.96]",
            done ? "border border-ink text-ink" : "text-ink-2 hover:text-ink",
          )}
          data-slot="mark-done"
        >
          <Check aria-hidden className="size-4" strokeWidth={2.75} />
          {done ? "Done" : "Mark done"}
        </button>
      </div>
      {done && <HandledStamp />}
    </li>
  );
}
