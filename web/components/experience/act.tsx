"use client";
// What each post on Home asks the reader to do (the Home prototype, round 2, 2026-12-03; the
// owner: "each one should invoke action"). One verb per incident, read from its own data:
//   - a verdict that asks something of customers (act now, worth checking): open its steps and
//     tick them off; "Update now" when the first step is an update;
//   - not enough known yet: follow the organisation, so its next incident shows first;
//   - no action needed: "Got it", one tap, kept as done in this browser;
//   - no verdict (research, news): read it.
// The steps open in a sheet over the page (steps-sheet.tsx); finishing them stamps the incident
// "Handled" in this browser. Nothing here says the reader is safe or affected.
import { BellPlus, BookOpen, Check, ListChecks, RefreshCw, type LucideIcon } from "lucide-react";
import { createContext, useContext } from "react";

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

export type Act = {
  handled: string[];
  followed: (item: FeedItem) => boolean;
  run: (item: FeedItem) => void;
  share: (item: FeedItem) => void;
  /** Mark an incident done (or not) in this browser, and as a response when signed in. */
  mark: (item: FeedItem, done: boolean) => void;
};

export const ActContext = createContext<Act | null>(null);

export function useAct(): Act {
  const act = useContext(ActContext);
  if (!act) throw new Error("useAct outside Home");
  return act;
}
