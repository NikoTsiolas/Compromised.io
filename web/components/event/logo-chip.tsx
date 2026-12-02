// An organisation named in the incident page's text, wearing its logo (#23, the owner, 2026-12-02:
// "if a company is affected have their logo in the description"): a small round mark beside the
// name, inline with the sentence. Only the organisation the logo belongs to (the event's own
// organisation) wears it; an attacker claim nobody else reported never does (lib/logos.ts sets
// no logo for it), and a name with no logo is plain bold text, never a placeholder letter.
import { Fragment, type ReactNode } from "react";

import { LogoMark } from "@/components/feed/logo-mark";
import { WithTerms } from "@/components/terms/term";
import type { FeedItem } from "@/lib/feed";
import { organisationInvolved } from "@/lib/post";
import { cn } from "@/lib/utils";

const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base" }) === 0;

/** Whether `name` is the organisation whose logo the item carries. */
export function wearsLogo(item: FeedItem, name: string, key?: string | null): boolean {
  if (!item.logo || !item.organization || !organisationInvolved(item)) return false;
  return same(name, item.organization) || Boolean(key && item.organizationKey && key === item.organizationKey);
}

export function LogoChip({
  item,
  name,
  logoKey,
  className,
}: {
  item: FeedItem;
  name: string;
  /** The role's catalog key, matched against the organisation's. */
  logoKey?: string | null;
  className?: string;
}) {
  const logo = wearsLogo(item, name, logoKey) ? item.logo : null;
  return (
    <span className={cn("font-bold text-ink", logo && "whitespace-nowrap", className)} data-slot="org" data-logo-chip={logo ? "" : undefined}>
      {logo && (
        <span
          aria-hidden
          className="relative -top-px mr-1.5 inline-grid size-[1.15em] place-items-center overflow-hidden rounded-full bg-surface align-middle ring-1 ring-rule"
        >
          <LogoMark logo={logo} use="mark" label={false} className="size-[70%] fill-ink" />
        </span>
      )}
      {name}
    </span>
  );
}

/** Running text with the organisation's first mention wearing its logo chip, and every known
 * term explained in place. */
export function OrgText({ item, text }: { item: FeedItem; text: string }) {
  const org = item.logo && organisationInvolved(item) ? item.organization : null;
  const at = org ? text.toLocaleLowerCase().indexOf(org.toLocaleLowerCase()) : -1;
  if (!org || at < 0) return <WithTerms text={text} />;
  const parts: ReactNode[] = [
    <WithTerms key="a" text={text.slice(0, at)} />,
    <LogoChip key="org" item={item} name={text.slice(at, at + org.length)} className="font-semibold" />,
    <WithTerms key="b" text={text.slice(at + org.length)} />,
  ];
  return <Fragment>{parts}</Fragment>;
}
