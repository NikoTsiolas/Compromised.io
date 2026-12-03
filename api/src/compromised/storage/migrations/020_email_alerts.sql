-- Email for one reader (docs/api-email-and-teams.md, section 1): alerts when a service on their
-- list is hit, a weekly digest, and the outbox every email goes through.
-- Both kinds start off; nothing is emailed until the reader turns it on.

create table account_email (
    account_id bigint primary key references accounts (id) on delete cascade,
    alerts boolean not null default false,
    -- When alerts were last turned on. No incident first seen before it is ever alerted.
    alerts_since timestamptz,
    digest boolean not null default false,
    -- Named (signed) in unsubscribe links instead of the account id. Never shown elsewhere.
    mail_key uuid not null unique default gen_random_uuid(),
    updated_at timestamptz not null
);

-- One row per alert queued: an account is alerted once per incident per verdict level, so an
-- incident is alerted again only when its verdict rises to a level not yet sent.
create table account_alerts (
    account_id bigint not null references accounts (id) on delete cascade,
    event_id bigint not null references events (id) on delete cascade,
    level text not null,
    queued_at timestamptz not null,
    primary key (account_id, event_id, level)
);

-- Every email is written here first, in the same transaction as the record that caused it, and
-- sent by the worker afterwards. ``dedupe_key`` makes queueing at most once; the provider's
-- Idempotency-Key (derived from it) makes a retried send after a crash harmless. The address and
-- the words are cleared once the email is sent or given up on; the row stays so the same email
-- is never queued again.
create table mail_outbox (
    id bigint generated always as identity primary key,
    dedupe_key text not null unique,
    kind text not null check (kind in ('alert', 'digest', 'team_invite', 'team_digest')),
    account_id bigint references accounts (id) on delete cascade,
    recipient_id uuid,  -- a team colleague's address (foreign key added in 021)
    to_address text,
    subject text,
    text_body text,
    html_body text,
    headers jsonb,
    status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
    attempts int not null default 0,
    next_attempt_at timestamptz not null,
    created_at timestamptz not null,
    sent_at timestamptz
);
create index mail_outbox_pending on mail_outbox (next_attempt_at) where status = 'pending';

-- Weekly runs done ('digest' for readers, 'team_digest' for teams), so a week's digests are
-- worked out once. A run that stops halfway is run again; the outbox's keys stop duplicates.
create table digest_weeks (
    kind text not null,
    week text not null,  -- ISO week, such as 2026-W49
    done_at timestamptz not null,
    primary key (kind, week)
);
