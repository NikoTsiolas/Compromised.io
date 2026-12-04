// A company's round mark, beside its written name: its logo (Brandfetch's full-colour square icon
// filling the disc, else Simple Icons' single-colour mark, #20) on the site's neutral picture
// ground. Never a letter (logos coverage, 2026-12-04: "no letter tiles and no invented marks"):
// with no logo, or one that fails to load, the disc stays empty on that ground, the same shape,
// and the name written beside it says who it is. With no named organisation, a quiet dashed
// circle: the post is still from somewhere, but we do not know whom. Decorative throughout.
import { LogoMark } from "@/components/feed/logo-mark";
import type { Logo } from "@/lib/feed";
import { cn } from "@/lib/utils";

export function CompanyAvatar({
  organization,
  logo,
  size = "md",
  className,
}: {
  organization: string | null | undefined;
  logo: Logo | null | undefined;
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Kept for callers written before 2026-12-04; a letter is never drawn now. */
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
  return (
    <span
      aria-hidden
      data-avatar={logo ? "logo" : "none"}
      className={cn("grid flex-none place-items-center overflow-hidden rounded-full bg-pic", box, className)}
    >
      {logo && (
        <LogoMark
          logo={logo}
          use="mark"
          label={false}
          className={cn("fill-current object-contain text-ink", size === "sm" ? "size-[13px]" : size === "lg" ? "size-[26px]" : "size-[18px]")}
        />
      )}
    </span>
  );
}
