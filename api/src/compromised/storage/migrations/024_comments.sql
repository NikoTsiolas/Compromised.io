-- Comments on an incident (docs/api-comments.md; docs/wiki/accounts-and-privacy.md, "Comments
-- allowed, 2026-12-03"). Stored: the text, the incident, the author's account, the name shown
-- ("Anonymous" or the display name at the time of posting), the time and the review state. No
-- address, device or browser detail is kept. A comment goes with its account and its incident.
create table comments (
    id bigserial primary key,
    event_id bigint not null references events (id) on delete cascade,
    account_id bigint not null references accounts (id) on delete cascade,
    body text not null check (char_length(body) between 1 and 1000),
    shown_name text not null check (char_length(shown_name) between 1 and 40),
    posted_at timestamptz not null,
    -- held: waiting for Niko; approved: public; rejected: never shown; removed: taken down after
    -- being public. An author deleting their own comment deletes the row.
    state text not null default 'held' check (state in ('held', 'approved', 'rejected', 'removed')),
    decided_at timestamptz
);
create index comments_event on comments (event_id, state, id);
create index comments_account on comments (account_id, posted_at);
create index comments_held on comments (id) where state = 'held';

-- One report per reader per comment: the pair is all that is kept, only to refuse a second
-- report from the same reader. Gone with the comment or the account.
create table comment_reports (
    comment_id bigint not null references comments (id) on delete cascade,
    account_id bigint not null references accounts (id) on delete cascade,
    primary key (comment_id, account_id)
);
