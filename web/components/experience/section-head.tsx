// A section's head on Home, copied from The New Yorker's web home ("Today's Mix", "The Lede"):
// a #E5E5E5 hairline across the content, 32px, then the title centred in their display face at
// 28/32 (an optional italic line under it, as their "A daily column…" lines), 48px to the stories.
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function SectionHead({ id, title, line, aside, className }: { id: string; title: string; line?: string; count?: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <header className={cn("border-t border-(--ny-rule) pt-8 pb-10 text-center lg:pb-12", className)}>
      <h2 id={id} className="ny-display text-[24px] leading-[28px] text-(--ny-ink) lg:text-[28px] lg:leading-[32px]">
        {title}
      </h2>
      {line && <p className="ny-text mx-auto mt-2 max-w-[60ch] text-[17px] leading-6 text-(--ny-dek) italic">{line}</p>}
      {aside && <div className="mt-3 flex items-center justify-center gap-3">{aside}</div>}
    </header>
  );
}
