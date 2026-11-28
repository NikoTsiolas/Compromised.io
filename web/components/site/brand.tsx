// The logo slot (#18): one component for the brand wherever it appears. Today it is the
// typographic wordmark; once the owner's logo is set in lib/brand.ts it draws that mark (beside
// the wordmark) or the whole lockup, in the same 28px-tall box, so the header never reflows.
import Link from "next/link";

import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

export function Brand({ className }: { className?: string }) {
  const { name, mark } = BRAND;
  return (
    <Link
      href="/"
      aria-label={`${name}, home`}
      className={cn("inline-flex h-7 items-center gap-2 text-ink", className)}
    >
      {mark && (
        // eslint-disable-next-line @next/next/no-img-element -- a local SVG, drawn at its size
        <img
          src={mark.src}
          alt=""
          height={28}
          width={Math.round((mark.width / mark.height) * 28)}
          className="h-7 w-auto"
        />
      )}
      {(!mark || mark.kind === "mark") && (
        <span className="text-[21px] leading-7 font-bold tracking-[-0.025em]">{name}</span>
      )}
    </Link>
  );
}
