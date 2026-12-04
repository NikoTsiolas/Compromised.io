// What each post asks the reader to do, and its short label (shared by Home's client parts and the
// server-rendered incident page). One verb per incident, read from its own data:
//   - a verdict that asks something of customers (act now, worth checking): its steps;
//   - not enough known yet: follow the organisation;
//   - no action needed: "Got it";
//   - no verdict (research, news): read it.
// The short label (at most four words, the lead's review of concept A, 2026-12-03) comes from the
// kind and the first step's own words; the whole step stays the accessible name.
import { BellPlus, BookOpen, Check, ListChecks, RefreshCw, type LucideIcon } from "lucide-react";

import type { FeedItem } from "@/lib/feed";

export type Verb = { kind: "steps" | "follow" | "ack" | "share" | "read"; label: string; Icon: LucideIcon };

export function verbFor(item: FeedItem, followed: boolean): Verb {
  const level = item.verdict?.level;
  if (level === "act_now" || level === "worth_checking") {
    if (/^update\b/i.test(item.firstStep ?? "")) return { kind: "steps", label: "Update now", Icon: RefreshCw };
    return { kind: "steps", label: level === "act_now" ? "Do the steps" : "Check it", Icon: ListChecks };
  }
  const who = item.victims?.[0]?.name ?? item.organization;
  if (level === "not_enough_known" && who) return followed ? { kind: "follow", label: "Following", Icon: Check } : { kind: "follow", label: who.length <= 14 ? `Follow ${who}` : "Follow for news", Icon: BellPlus };
  if (level === "no_action") return { kind: "ack", label: "Got it", Icon: Check };
  return { kind: "read", label: "Read it", Icon: BookOpen };
}


/** The action's short label on Home (at most three or four words, the lead's review of the
 * concept, 2026-12-03), from its kind and its first step's own words; the whole step stays the
 * accessible name and is shown on the incident page. */
export function shortAction(item: FeedItem, followed: boolean): string {
  const verb = verbFor(item, followed);
  const step = item.firstStep ?? "";
  if (verb.kind === "follow") return followed ? "Following" : "Follow";
  if (verb.kind === "ack") return "Got it";
  if (verb.kind === "read") return "Read it";
  if (verb.kind === "share") return "Share";
  if (/^update|install|restart/i.test(step)) return "Update now";
  // a step that asks for a new password (not one naming a product such as 1Password)
  if (/\b(change|reset|new)\b[^.]*\bpassword|\bpasskey/i.test(step)) return "Change password";
  if (/statement|bank|card|payment/i.test(step)) return "Check statements";
  if (/scam|phish|link|message|email/i.test(step)) return "Watch for scams";
  if (/notice|letter/i.test(step)) return "Watch for a notice";
  if (/two-factor|2fa|sign-in|login/i.test(step)) return "Secure sign-in";
  return "Check it";
}

