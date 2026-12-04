// A section's head on Home, after The New Yorker's web pages ("The Latest", "Features"): the title
// centred in the serif between two hairlines, a one-line purpose under it, and at the right edge a
// count in the data face and any controls. Nothing above the title.
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function SectionHead({ id, title, line, count, aside, className }: { id: string; title: string; line?: string; count?: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <header className={cn("border-y border-rule py-5 sm:py-6", className)}>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <span className="data text-[0.8125rem] text-ink-2 max-sm:hidden" data-slot="section-count">
          {count}
        </span>
        <h2 id={id} className="serif text-center text-[1.75rem] leading-[1.1] text-balance text-ink max-sm:col-span-3 sm:text-[2.25rem]">
          {title}
        </h2>
        <div className="flex items-center justify-end gap-2 max-sm:col-span-3 max-sm:justify-center">{aside}</div>
      </div>
      {line && <p className="serif-text mx-auto mt-2 max-w-[60ch] text-center text-[1rem] leading-6 text-ink-2 italic">{line}</p>}
    </header>
  );
}
