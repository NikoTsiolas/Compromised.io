-- Incident quality (#21).
-- batch_key: the key of a vendor's patch release (MSRC) or a same-day batch of exploited flaws
-- (CISA KEV) this event holds as members (pipeline.batches.key_for); null for any other event.
-- release_kind / release_summary: set when the event holds at least two such members; the
-- summary is a fixed template filled with counts (pipeline.batches.describe).
-- organization_confidence: how surely the organisation was the one hit ('strong' or 'weak',
-- pipeline.extractor.Affected.confidence); null when no organisation is known.
-- organization_hit: the event is an organisation actually being hit (pipeline.scope.HIT_RULE),
-- what the globe, "Companies hit most" and the calendar count.
alter table events add column batch_key text;
create unique index events_batch_key on events (batch_key) where batch_key is not null;
alter table events add column release_kind text;
alter table events add column release_summary text;
alter table events add column organization_confidence text;
alter table events add column organization_hit boolean not null default false;
create index events_organization_hit on events (published_at) where organization_hit;
