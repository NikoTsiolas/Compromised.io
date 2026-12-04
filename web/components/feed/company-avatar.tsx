// The affected company as a post's avatar (Option A): its logo (Brandfetch's square icon filling
// the disc, else Simple Icons' mark, #20) when one resolves, otherwise its lettermark, on the same tinted ground its picture tile
// uses (so one company always looks the same). With no named organisation, a quiet dashed
// circle: the post is still from somewhere, but we do not know whom. Decorative: the company's
// name is always written beside it. One mark for a company everywhere (#18): 40px in a post's
// header, 26px (`size="sm"`) in the sidebar's "Companies hit most". If the logo fails to load,
// the lettermark takes its place in the same disc.
import { LogoMark } from "@/components/feed/logo-mark";
import { lettermark, tintFor } from "@/components/feed/event-tile";
import type { Logo } from "@/lib/feed";
import { cn } from "@/lib/utils";

export function CompanyAvatar({
  organization,
  logo,
  size = "md",
  className,
  noLetter = false,
}: {
  organization: string | null | undefined;
  logo: Logo | null | undefined;
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Home (2026-12-03): a logo that fails to load leaves the quiet disc, never a letter. */
  noLetter?: boolean;
}) {
  const box = size === "sm" ? "size-[26px]" : size === "lg" ? "size-14" : "size-10";
  if (!organization) {
    return (
      <span
        aria-hidden
        data-avatar="unknown"
        className={cn(
          "block flex-none rounded-full border border-dashed border-ink-3/60",
          box,
          className,
        )}
      />
    );
  }
  const letter = (
    <span className={cn("font-bold text-ink", size === "sm" ? "text-[0.6875rem] leading-none" : size === "lg" ? "text-[1.125rem] leading-6" : "text-[0.9375rem] leading-5")}>
      {lettermark(organization)}
    </span>
  );
  return (
    <span
      aria-hidden
      data-avatar={logo ? "logo" : "lettermark"}
      data-tile={tintFor(organization)}
      className={cn(
        // with no letter to fall back on, no disc either: a logo that fails leaves only space
        noLetter ? cn("grid flex-none place-items-center overflow-hidden rounded-full", !logo && "bg-pic") : "event-tile grid flex-none place-items-center overflow-hidden rounded-full",
        box,
        className,
      )}
    >
      {logo ? (
        <LogoMark
          logo={logo}
          use="mark"
          label={false}
          className={cn("fill-current object-contain text-ink", size === "sm" ? "size-[13px]" : size === "lg" ? "size-[26px]" : "size-[18px]")}
          fallback={noLetter ? null : letter}
        />
      ) : noLetter ? null : (
        letter
      )}
    </span>
  );
}
