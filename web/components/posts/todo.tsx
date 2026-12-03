// What to do (#23), the fourth answer every post gives. Two kinds that must never be confused:
// a source's own advice, quoted as the source's; and general guidance, which another ticket will
// write once per incident from reviewed standard steps. Guidance is always labelled as such and
// always carries the owner's caution: "AI generated and AI advice, so ... take it with a grain of
// salt and verify before using it". With neither, the post says so plainly: no invented advice.
import { Info, ListChecks, Quote } from "lucide-react";

import type { FeedItem } from "@/lib/feed";
import { answer, GUIDANCE_CAUTION, GUIDANCE_LABEL } from "@/lib/post";
import { cn } from "@/lib/utils";

export function Todo({ item, compact = false }: { item: FeedItem; compact?: boolean }) {
  const { todo } = answer(item);
  // With no advice from a source, the first general step when the API sends one; otherwise
  // nothing (three audits of 2026-12-02: "What to do: no source has said yet" on nearly every
  // card said nothing, hundreds of times; the verdict above it already says how much to do).
  if (!todo) {
    if (!item.firstStep) return null;
    return (
      <p className={cn("flex gap-2.5 text-ink", compact ? "text-[0.8125rem] leading-[1.125rem]" : "text-[0.9375rem] leading-[1.375rem]")} data-slot="todo" data-kind="first-step">
        <ListChecks aria-hidden className="mt-[2px] size-4 flex-none text-ink-3" strokeWidth={1.75} />
        <span className="min-w-0">
          <span className="font-bold">First step: </span>
          {item.firstStep}
        </span>
      </p>
    );
  }
  const source = todo.kind === "source";
  return (
    <div
      className={cn("flex gap-2.5 text-ink", compact ? "text-[0.8125rem] leading-[1.125rem]" : "text-[0.9375rem] leading-[1.375rem]")}
      data-slot="todo"
      data-kind={todo.kind}
    >
      {source ? (
        <Quote aria-hidden className="mt-[3px] size-4 flex-none text-ink-3" strokeWidth={1.75} />
      ) : (
        <Info aria-hidden className="mt-[3px] size-4 flex-none text-ink-3" strokeWidth={1.75} />
      )}
      <p className={cn("min-w-0", compact && source && "line-clamp-3")}>
        <span className="font-bold">{source ? "What to do, from the source: " : `${GUIDANCE_LABEL}: `}</span>
        {todo.text}
        {!source && (
          <span className="mt-0.5 block text-[0.8125rem] leading-[1.125rem] text-ink-3" data-slot="guidance-caution">
            {GUIDANCE_CAUTION}
          </span>
        )}
      </p>
    </div>
  );
}
