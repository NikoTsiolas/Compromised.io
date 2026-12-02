-- Teams (workplaces), docs/api-email-and-teams.md, section 2. Nothing here records which member
-- did or read what: no inviter, no reads, no per-member activity.

create table teams (
    id uuid primary key default gen_random_uuid(),
    name text not null check (length(name) between 1 and 60),
    created_at timestamptz not null
);

create table team_members (
    id uuid primary key default gen_random_uuid(),
    team_id uuid not null references teams (id) on delete cascade,
    account_id bigint not null references accounts (id) on delete cascade,
    role text not null check (role in ('owner', 'member')),
    joined_at timestamptz not null,
    unique (team_id, account_id)
);
create index team_members_account on team_members (account_id);

-- The tools the company uses: catalog entries or free text, as in account_services.
create table team_tools (
    id uuid primary key default gen_random_uuid(),
    team_id uuid not null references teams (id) on delete cascade,
    catalog_key text,
    name text,
    created_at timestamptz not null,
    added_order bigint generated always as identity,
    check ((catalog_key is null) <> (name is null)),
    check (name is null or length(name) <= 100)
);
create unique index team_tools_key on team_tools (team_id, catalog_key) where catalog_key is not null;
create unique index team_tools_name on team_tools (team_id, lower(name)) where name is not null;

-- Chat channels: Slack or Microsoft Teams incoming webhooks. The URL is a secret: stored only
-- encrypted (Fernet, WEBHOOK_ENCRYPTION_KEY); ``url_hint`` is the host and its last 4 characters.
create table team_channels (
    id uuid primary key default gen_random_uuid(),
    team_id uuid not null references teams (id) on delete cascade,
    kind text not null check (kind in ('slack', 'teams')),
    label text not null check (length(label) between 1 and 60),
    url_encrypted bytea not null,
    url_hint text not null,
    status text not null default 'active' check (status in ('active', 'disabled')),
    failures int not null default 0,
    disabled_reason text,
    created_at timestamptz not null,
    last_posted_at timestamptz
);

-- Colleagues' addresses for the team's weekly email: double opt-in. ``email_hash`` is the keyed
-- hash used by the "never email me" block (mail_blocklist).
create table team_recipients (
    id uuid primary key default gen_random_uuid(),
    team_id uuid not null references teams (id) on delete cascade,
    email text not null,
    email_hash text not null,
    status text not null check (status in ('pending', 'confirmed')),
    token_hash text unique,          -- SHA-256 of the confirmation token; cleared once used
    token_expires_at timestamptz,
    invited_at timestamptz not null,
    confirmed_at timestamptz,
    unique (team_id, email)
);
create index team_recipients_hash on team_recipients (email_hash);

alter table mail_outbox add constraint mail_outbox_recipient
    foreign key (recipient_id) references team_recipients (id) on delete cascade;

-- Confirmation emails sent, by keyed hash of the address only, to limit how many one address
-- receives from all teams together. Rows older than 30 days are deleted.
create table invitation_sends (
    email_hash text not null,
    sent_at timestamptz not null
);
create index invitation_sends_hash on invitation_sends (email_hash, sent_at);

-- Invitations made, by team and time only (no address, no inviter), so the per-team daily
-- limit cannot be reset by removing addresses. Rows older than 30 days are deleted.
create table team_invitation_log (
    team_id uuid not null,
    invited_at timestamptz not null
);
create index team_invitation_log_team on team_invitation_log (team_id, invited_at);

-- Addresses that asked never to be invited again, as a keyed hash only.
create table mail_blocklist (
    email_hash text primary key,
    created_at timestamptz not null
);

-- One post per channel per incident per verdict level (again only when the verdict rises).
create table team_posts (
    channel_id uuid not null references team_channels (id) on delete cascade,
    event_id bigint not null references events (id) on delete cascade,
    level text not null,
    status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
    attempts int not null default 0,
    next_attempt_at timestamptz not null,
    queued_at timestamptz not null,
    posted_at timestamptz,
    primary key (channel_id, event_id, level)
);
create index team_posts_pending on team_posts (next_attempt_at) where status = 'pending';
