-- Round 2 of the incident page (docs/api-incident-substance.md, sections 6, 9, 10).

-- The verdict for a customer of the affected organisation (pipeline.verdict). The first five
-- columns are what the email-and-teams branch reads; ``decided_at`` changes only when the level
-- or the reason does. The model's proposal is kept beside the rules' and counts only while made
-- for the same ``fingerprint`` of the evidence.
create table event_verdicts (
    event_id bigint primary key references events (id) on delete cascade,
    level text not null
        check (level in ('act_now', 'worth_checking', 'no_action', 'not_enough_known')),
    reason text not null,
    ai_assisted boolean not null,
    decided_at timestamptz not null,
    basis jsonb not null default '[]',
    floor text check (floor in ('act_now', 'worth_checking')),
    fingerprint text not null,
    rule_level text not null,
    rule_reason text not null,
    assessable boolean not null,  -- whether the model may be asked (pipeline.verdict)
    ai_level text,
    ai_reason text,
    ai_model text,
    ai_at timestamptz,
    ai_fingerprint text,
    ai_attempts int not null default 0
);
create index event_verdicts_unassessed on event_verdicts (event_id)
    where assessable and ai_fingerprint is distinct from fingerprint;

-- Reactions replace likes: one of each kind per account per incident. The kinds are a fixed list
-- in compromised/reactions.py (checked there, so the list can change without a migration).
create table event_reactions (
    account_id bigint not null references accounts (id) on delete cascade,
    event_id bigint not null references events (id) on delete cascade,
    kind text not null check (kind ~ '^[a-z_]{1,30}$'),
    created_at timestamptz not null,
    primary key (account_id, event_id, kind)
);
create index event_reactions_event on event_reactions (event_id, kind);
insert into event_reactions (account_id, event_id, kind, created_at)
    select account_id, event_id, 'useful', created_at from event_likes;
drop table event_likes;

-- Ticked guidance steps, per account, per incident, by the playbook's stable step id.
create table step_progress (
    account_id bigint not null references accounts (id) on delete cascade,
    event_id bigint not null references events (id) on delete cascade,
    step_id text not null check (step_id ~ '^[a-z0-9-]{1,60}$'),
    done_at timestamptz not null,
    primary key (account_id, event_id, step_id)
);
create index step_progress_event on step_progress (event_id, step_id);
