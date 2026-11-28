// The logo slot (#18): the owner's horizontal lockup as he drew it (the mark and the word, the
// word already outlined), his light-ground file or, in the dark theme, his dark-ground one, at a
// fixed height so the header never reflows. Where space is tight (`compact`, and below 360px
// wide) his mark alone. The link carries the name, so the pictures are decorative.
import Link from "next/link";

import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

export function Brand({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { name, logo, mark } = BRAND;
  const h = 26;
  const w = Math.round((logo.width / logo.height) * h);
  return (
    <Link href="/" aria-label={`${name}, home`} className={cn("inline-flex h-8 items-center", className)}>
      <span className={cn("flex-none", compact ? "hidden" : "max-[359px]:hidden")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the owner's SVG, drawn as is */}
        <img src={logo.light} alt="" width={w} height={h} className="h-[26px] w-auto dark:hidden" />
        {/* eslint-disable-next-line @next/next/no-img-element -- the owner's SVG, drawn as is */}
        <img src={logo.dark} alt="" width={w} height={h} className="hidden h-[26px] w-auto dark:block" />
      </span>
      <span className={cn("flex-none", !compact && "min-[360px]:hidden")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the owner's SVG, drawn as is */}
        <img src={mark.light} alt="" width={h} height={h} className="size-[26px] dark:hidden" />
        {/* eslint-disable-next-line @next/next/no-img-element -- the owner's SVG, drawn as is */}
        <img src={mark.dark} alt="" width={h} height={h} className="hidden size-[26px] dark:block" />
      </span>
    </Link>
  );
}
