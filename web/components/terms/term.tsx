"use client";

// A term explained where it stands (#23): the word or CVE number stays as written, underlined with
// a fine dotted line, and its plain explanation opens beside it on hover, on a press or tap, and
// from the keyboard (it is a button; Enter or Space opens it, Escape closes it). On shadcn's
// Popover (Base UI). The explanation names the term and links to the Terminology page.
import Link from "next/link";
import type { ReactNode } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { findTerms, type Term as TermEntry } from "@/lib/terms";

export function Term({ term, children }: { term: TermEntry; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={250}
        // above a card's stretched headline link, so a term in a card's sentence can be pressed
        className="term relative z-[1] cursor-help text-left underline decoration-ink-3 decoration-dotted decoration-1 underline-offset-[3px] hover:decoration-ink focus-visible:rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--c-focus)"
        aria-label={`${typeof children === "string" ? children : term.term}: what this means`}
        nativeButton
        render={<button type="button" />}
      >
        {children}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        className="w-[min(320px,calc(100vw-32px))] gap-1.5 rounded-[12px] bg-ink p-3.5 text-[0.875rem] leading-5 text-background ring-0"
      >
        <p className="font-bold">{term.term}</p>
        <p>{term.plain}</p>
        <Link href={`/terminology#${term.id}`} className="text-[0.8125rem] underline underline-offset-4 opacity-80 hover:opacity-100">
          All terms
        </Link>
      </PopoverContent>
    </Popover>
  );
}

/** Running text with every known term and CVE number explained in place (first mention each). */
export function WithTerms({ text }: { text: string }) {
  return (
    <>
      {findTerms(text).map((part, i) =>
        "term" in part ? (
          <Term key={i} term={part.term}>
            {part.text}
          </Term>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}
