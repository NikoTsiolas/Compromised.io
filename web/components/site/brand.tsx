// The logo slot (#18): the brand wherever it appears, from lib/brand.ts. The owner's mark (his
// light-ground variant, or his dark-ground one in the dark theme) beside the wordmark in the
// site's Helvetica stack, as in his horizontal lockup, in a box of fixed height so the header
// never reflows.
import Link from "next/link";

import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

export function Brand({ className }: { className?: string }) {
  const { name, mark } = BRAND;
  const img = "size-8 flex-none";
  return (
    <Link
      href="/"
      aria-label={`${name}, home`}
      className={cn("inline-flex h-8 items-center gap-2 text-ink", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- the owner's SVG, drawn as is */}
      <img src={mark.light} alt="" width={32} height={32} className={cn(img, "dark:hidden")} />
      {/* eslint-disable-next-line @next/next/no-img-element -- the owner's SVG, drawn as is */}
      <img src={mark.dark} alt="" width={32} height={32} className={cn(img, "hidden dark:block")} />
      <span className="text-[21px] leading-7 font-bold tracking-[-0.025em]">{name}</span>
    </Link>
  );
}
