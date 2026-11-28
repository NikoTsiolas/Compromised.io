// The top-level destinations: the incident log, the first page (named "Incidents" since #18; its
// id stays "featured"), the Feed (#16), Lookup (#12) and How we score, the page that explains the
// trust score every incident carries. Plain links with aria-current, in a calm sans: the current
// one underlined in ink (the owner, 2026-11-28: "instead of the pill around the selected page have
// it underlined"), the others quiet until pointed at.
// Centred in the masthead from 768px; on a row of their own under the brand below that.
import Link from "next/link";

import { cn } from "@/lib/utils";

export type Destination = "featured" | "feed" | "lookup" | "how";

const DESTINATIONS: { id: Destination; label: string; href: string }[] = [
  { id: "featured", label: "Incidents", href: "/" },
  { id: "feed", label: "Feed", href: "/feed" },
  { id: "lookup", label: "Lookup", href: "/lookup" },
  { id: "how", label: "How we score", href: "/how-we-score" },
];

export function PrimaryNav({
  current,
  className,
}: {
  current?: Destination;
  className?: string;
}) {
  return (
    <nav aria-label="Primary" className={className}>
      <ul className="flex items-center gap-0.5 overflow-x-auto [scrollbar-width:none]">
        {DESTINATIONS.map((d) => {
          const on = d.id === current;
          return (
            <li key={d.id} className="flex flex-none">
              <Link
                href={d.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "relative inline-flex min-h-10 items-center px-3 text-[15px] leading-5 whitespace-nowrap text-ink-3 transition-colors duration-(--motion-fast) hover:text-ink",
                  "after:absolute after:inset-x-3 after:bottom-1.5 after:h-0.5 after:rounded-full after:bg-ink after:opacity-0",
                  on && "font-medium text-ink after:opacity-100",
                )}
              >
                {d.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
