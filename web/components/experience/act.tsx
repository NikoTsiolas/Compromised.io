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
import { createContext, useContext } from "react";

import type { FeedItem } from "@/lib/feed";

export { verbFor, shortAction, type Verb } from "@/lib/action-label";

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
