-- What makes an incident page worth opening (docs/api-incident-substance.md).
--
-- impact: what was involved and who is affected (pipeline.impact), each value with the source
-- words and record behind it. Derived from the records on every refresh, like roles.
-- ai_impact: the model's checked proposals for the same (pipeline.enricher), kept apart so a
-- refresh by the rules never loses them.
-- action_record_id: the source record whose words or field the action line comes from.
alter table events add column impact jsonb;
alter table events add column ai_impact jsonb;
alter table events add column action_record_id bigint references source_records (id)
    on delete set null;

-- General guidance (pipeline.guidance): the playbook and steps the rules chose, the names that
-- fill the steps' slots, and, when the model tailored it, its choice and order of the same
-- steps. ``fingerprint`` changes only when the incident's evidence changes materially; the
-- model's tailoring counts only while ``ai_fingerprint`` equals it.
create table event_guidance (
    event_id bigint primary key references events (id) on delete cascade,
    playbook text not null,
    step_ids text[] not null,
    organisation text,
    product text,
    fingerprint text not null,
    generated_at timestamptz not null,
    ai_step_ids text[],
    ai_organisation text,
    ai_product text,
    ai_model text,
    ai_at timestamptz,
    ai_fingerprint text,
    ai_attempts int not null default 0
);
create index event_guidance_untailored on event_guidance (event_id)
    where ai_fingerprint is distinct from fingerprint;

-- Views: a count only. Nothing about who viewed is stored anywhere (compromised.engagement).
alter table events add column view_count bigint not null default 0;

-- Likes: one per account per incident. Removed with the account or the incident.
create table event_likes (
    account_id bigint not null references accounts (id) on delete cascade,
    event_id bigint not null references events (id) on delete cascade,
    created_at timestamptz not null,
    primary key (account_id, event_id)
);
create index event_likes_event on event_likes (event_id);
