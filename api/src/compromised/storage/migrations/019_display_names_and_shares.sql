-- An optional display name on the account, shown on share links (docs/api-incident-substance.md,
-- section 11). Plain text, 1 to 40 characters, never the email address (checked in
-- compromised.accounts.normalise_display_name).
alter table accounts add column display_name text
    check (display_name is null or char_length(display_name) between 1 and 40);

-- Share links: only the SHA-256 of the random token is stored. The sharer's name is read from the
-- account when the link is opened, so changing or removing the name changes the link, and
-- deleting the account deletes its shares.
create table shares (
    token_hash text primary key,
    event_id bigint not null references events (id) on delete cascade,
    account_id bigint not null references accounts (id) on delete cascade,
    anonymous boolean not null,
    created_at timestamptz not null,
    expires_at timestamptz not null
);
create index shares_account on shares (account_id);

-- Defaults for the verdict's own bookkeeping columns (018), so a row inserted with only the five
-- columns the email-and-teams branch reads (event_id, level, reason, ai_assisted, decided_at) is
-- valid. The pipeline always writes every column; such a row is replaced on the next refresh.
alter table event_verdicts alter column fingerprint set default '';
alter table event_verdicts alter column rule_level set default 'not_enough_known';
alter table event_verdicts alter column rule_reason set default '';
alter table event_verdicts alter column assessable set default false;
