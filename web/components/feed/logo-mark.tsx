// A company's logo wherever it appears (#19): the round mark, the picture tile and the post card
// all draw it through here, so a logo service (#20) can be added in one place. Today a logo is a
// Simple Icons path drawn in the ink colour; a logo with a `url` (as the service will send) is
// loaded by the reader's browser with no referrer, never through our server.
import type { Logo } from "@/lib/feed";

export function LogoMark({
  logo,
  className,
  label = true,
}: {
  logo: Logo;
  className?: string;
  /** Named for screen readers ("1Password logo"), or decorative beside a written name. */
  label?: boolean;
}) {
  const named = label ? { role: "img", "aria-label": `${logo.title} logo` } : { "aria-hidden": true };
  if (logo.url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a logo service's image, as sent
      <img
        src={logo.url}
        alt={label ? `${logo.title} logo` : ""}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        className={className}
      />
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} {...named}>
      <path d={logo.path} />
    </svg>
  );
}
