// The affected company as a post's avatar (Option A): its logo from Simple Icons when the
// catalog resolves one, otherwise its lettermark, on the same tinted ground its picture tile
// uses (so one company always looks the same). With no named organisation, a quiet dashed
// circle: the post is still from somewhere, but we do not know whom. Decorative: the company's
// name is always written beside it. One mark for a company everywhere (#18): 40px in a post's
// header, 26px (`size="sm"`) in the sidebar's "Companies hit most"; a logo service (#20) can fill
// `logo` later without changing the callers.
import { LogoMark } from "@/components/feed/logo-mark";
import { lettermark, tintFor } from "@/components/feed/event-tile";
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
  size?: "sm" | "md";
  className?: string;
}) {
  const box = size === "sm" ? "size-[26px]" : "size-10";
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
      data-avatar={logo ? "logo" : "lettermark"}
      data-tile={tintFor(organization)}
      className={cn(
        "event-tile grid flex-none place-items-center overflow-hidden rounded-full",
        box,
        className,
      )}
    >
      {logo ? (
        <LogoMark
          logo={logo}
          label={false}
          className={cn("fill-current object-contain text-ink", size === "sm" ? "size-[13px]" : "size-[18px]")}
        />
      ) : (
        <span className={cn("font-bold text-ink", size === "sm" ? "text-[11px] leading-none" : "text-[15px] leading-5")}>
          {lettermark(organization)}
        </span>
      )}
    </span>
  );
}
