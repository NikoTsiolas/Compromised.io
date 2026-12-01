// One incident as a post (#18, rebuilt for #19, restructured 2026-12-01): the first page, search
// and the lookup share one post, components/bencho-pro/source-card. It is called by the event
// itself (its title until #22 sends a headline); each outlet is a link to its own report. Every
// string from the API is rendered as React text.
import { SourceCard } from "@/components/bencho-pro/source-card/source-card";
import { TechnicalFacts } from "@/components/feed/story-parts";
import type { FeedItem } from "@/lib/feed";

export function IncidentCard({ item, now }: { item: FeedItem; now?: Date }) {
  return <SourceCard item={item} now={now} details={<TechnicalFacts item={item} />} />;
}
