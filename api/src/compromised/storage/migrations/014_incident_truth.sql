-- Incident truth (#22).
-- event_type: what kind of event the incident is (pipeline.roles.EVENT_TYPES), separate from its
-- topic (category). is_incident: false for research, announcements, legal or policy news and
-- commentary, which stay out of the incident views and counts.
-- event_roles: who was affected (victim), what was involved (product), who maintains it
-- (vendor) and who discovered or described it (reporter), each with the source record and the
-- words (evidence) or structured field that support it. Derived on every refresh
-- (pipeline.scope.refresh_event); records stay immutable.
-- organization_hit (013) now means: an incident with at least one evidenced victim, on the main
-- feed, reported by more than an attacker (pipeline.scope.HIT_RULE).
-- ai_event_type / ai_victim: the model's checked proposals (pipeline.enricher).
alter table events add column event_type text not null default 'other';
alter table events add column is_incident boolean not null default true;
alter table events add column ai_event_type text;
alter table events add column ai_victim text;

create table event_roles (
    id bigserial primary key,
    event_id bigint not null references events (id) on delete cascade,
    role text not null check (role in ('victim', 'product', 'vendor', 'reporter')),
    name text not null,
    organization_key text,
    record_id bigint references source_records (id) on delete set null,
    field text,
    evidence text not null,
    position int not null
);
create index event_roles_event on event_roles (event_id, role, position);
create index event_roles_victims on event_roles (lower(coalesce(organization_key, name)))
    where role = 'victim';
