-- A reader's report of a problem with an incident (#23), sent from the incident page's actions
-- menu for the team to review: the event, one of a fixed set of reasons and an optional short
-- note. Nothing about the reader is stored (no address, no account). A report goes with its
-- event when the event is deleted.
create table reports (
    id bigserial primary key,
    event_id bigint not null references events (id) on delete cascade,
    reason text not null check (
        reason in ('wrong_organisation', 'wrong_details', 'duplicate', 'not_an_incident', 'other')
    ),
    note text check (note is null or char_length(note) <= 500),
    created_at timestamptz not null default now()
);
create index reports_event on reports (event_id);
