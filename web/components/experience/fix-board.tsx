"use client";
// "Fix these today" on Home, in The New Yorker's black band (the home rebuild, 2026-12-03): their
// full-width #000 unit with white words, here holding the incidents with no picture that ask
// customers to update or check software lots of people use. Each row: the real mark (the
// maker's when the product has none, or nothing), the product's name in their display face, one
// plain line, the verdict in their rubric, the one action and "Mark done". A done row is struck
// through and stamped; the count says how many are done (the owner: "fun" through finishing
// things, never scores). Ticks are kept in this browser, and on the account when signed in.
import { Check } from "lucide-react";
import Link from "next/link";

import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { useAct } from "@/components/experience/act";
import { RollingNumber } from "@/components/experience/rolling-number";
import { aboutOf, ActionButton, titleOf } from "@/components/experience/tile";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import type { FeedItem } from "@/lib/feed";
import { VERDICT } from "@/lib/incident";
import { cn } from "@/lib/utils";

export function FixBoard({ items }: { items: FeedItem[] }) {
  const act = useAct();
  const done = items.filter((i) => act.handled.includes(i.id)).length;
  const clear = done === items.length;
  return (
    <section aria-labelledby="fix-title" className="bg-(--ny-dark) px-6 py-12 text-white lg:px-16 lg:py-16" data-slot="fix-board" data-clear={clear || undefined}>
      <header className="text-center">
        <h2 id="fix-title" className="ny-display text-[28px] leading-[32px] lg:text-[36px] lg:leading-[40px]">
          Fix these today
        </h2>
        <p className="ny-text mx-auto mt-3 max-w-[52ch] text-[17px] leading-6 text-[#e5e5e5] lg:text-[21px] lg:leading-[28px]">
          Updates and checks for software lots of people use. Mark each one once you have done it, or if you do not use it.
        </p>
        <p className="ny-ui mt-3 text-[12px] leading-4 text-[#a2a2a2]" data-slot="fix-count" data-done={done}>
          <RollingNumber value={done} /> of {items.length} done{clear ? ". Board clear." : ""}
        </p>
      </header>
      <ol className="mx-auto mt-10 grid max-w-[1184px] lg:grid-cols-2 lg:gap-x-16">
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
    <li className="fix-row hst-tile relative grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 overflow-hidden border-b border-white/20 py-6" data-slot="fix-row" data-handled={done || undefined}>
      {/* the real mark (the maker's when the product has none), or nothing: never a hole or a letter */}
      {item.logo && <CompanyAvatar noLetter organization={item.logo.title} logo={item.logo} className="bg-white" />}
      <div className={cn("min-w-0", !item.logo && "col-span-2")}>
        {item.verdict && <span className="ny-rubric block text-[#f5f5f5]">{VERDICT[item.verdict.level].label}</span>}
        <p className="ny-display fix-name mt-1 text-[22px] leading-[26px]">{name}</p>
        <p className="ny-text mt-1.5 line-clamp-2 text-[17px] leading-6 text-[#e5e5e5]">
          <Link href={`/events/${item.id}`} className="hover:underline hover:underline-offset-4">
            {titleOf(item).text}
          </Link>
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!done && <ActionButton item={item} />}
          <button
            type="button"
            onClick={() => act.mark(item, !done)}
            aria-pressed={done}
            aria-label={done ? `${name}: marked done. Undo` : `Mark ${name} done`}
            className="ny-pill min-h-9 border-white/30 bg-transparent px-3.5 text-[12px] text-white hover:border-white"
            data-slot="mark-done"
          >
            <Check aria-hidden className="size-4" strokeWidth={2} />
            {done ? "Done" : "Mark done"}
          </button>
        </div>
      </div>
      {done && <HandledStamp />}
    </li>
  );
}
