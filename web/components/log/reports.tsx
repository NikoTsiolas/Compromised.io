"use client";

// A card's reports: every publisher's headline in the order they were published, each linking
// to the publisher (#18). The headlines no longer lead; they are the incident's timeline. The
// opening motion is the one the "Technical details" expand uses (Bencho faq-accordion, a grid
// row easing 0fr -> 1fr), with state from the shadcn Collapsible.
import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { LocalTime } from "@/components/feed/local-time";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { FeedSource } from "@/lib/feed";

export function ReportsToggle({ sources }: { sources: FeedSource[] }) {
  const [open, setOpen] = useState(false);
  if (sources.length === 0) return null;
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="contents">
      <CollapsibleTrigger className="group/rp -my-1 inline-flex min-h-11 cursor-pointer items-center gap-1 text-[13px] leading-[18px] text-ink-2 underline-offset-4 hover:text-ink hover:underline">
        {/* One name whether open or not; the open state is aria-expanded, and the chevron. */}
        {sources.length === 1 ? "Read the report" : `Read the ${sources.length} reports`}
        <ChevronDown
          aria-hidden
          className="size-3.5 transition-[rotate] duration-(--motion-base) ease-(--ease-out) group-data-[panel-open]/rp:rotate-180"
        />
      </CollapsibleTrigger>
      <div
        data-open={open || undefined}
        className="order-last grid basis-full grid-rows-[0fr] transition-[grid-template-rows] duration-(--motion-base) ease-(--ease-out) data-open:grid-rows-[1fr]"
      >
        <div className="min-h-0 overflow-hidden">
          <CollapsibleContent>
            <ol aria-label="Reports, earliest first" className="flex flex-col gap-2 pt-1 pb-2">
              {sources.map((s) => (
                <li key={s.url} className="flex flex-col gap-0.5 text-[13px] leading-[18px]">
                  <span className="text-xs text-ink-3">
                    <LocalTime iso={s.publishedAt} style="short" className="font-mono" />
                    {" · "}
                    {s.publisher}
                  </span>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-ink underline decoration-rule decoration-1 underline-offset-[3px] hover:decoration-ink"
                  >
                    {s.headline}
                  </a>
                </li>
              ))}
            </ol>
          </CollapsibleContent>
        </div>
      </div>
    </Collapsible>
  );
}
