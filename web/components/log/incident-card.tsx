// One incident as a post (#18, rebuilt for #19): the incident log and the Feed share one card,
// components/bencho-pro/source-card (a large version of Bencho's Cover player, with the corner
// actions from Action node). Publishers' headlines never name the incident: the card's name is
// the API's template ("1Password data breach"), linking to its page; each report's headline is
// shown as that report's title while it is the one showing. Every string from the API is
// rendered as React text.
import { SourceCard } from "@/components/bencho-pro/source-card/source-card";
import { TechnicalFacts } from "@/components/feed/story-parts";
import type { FeedItem } from "@/lib/feed";

export function IncidentCard({ item, now }: { item: FeedItem; now?: Date }) {
  return <SourceCard item={item} now={now} details={<TechnicalFacts item={item} />} />;
}
