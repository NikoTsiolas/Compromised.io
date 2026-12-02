-- Accounts without passwords (#24). An account exists to remember the services a reader uses.
-- Stored: the email address (to send sign-in links and, later, alerts), the services, sessions
-- and outstanding sign-in links. Links and sessions are stored only as SHA-256 hashes of their
-- random tokens; nothing stored here can sign anyone in. No password, no name, no address of
-- the reader's computer, no browser details. What is kept for how long:
-- docs/wiki/accounts-and-privacy.md.

create table accounts (
    id bigint generated always as identity primary key,
    -- Normalised (compromised.accounts.normalise_email): trimmed, lower case, domain in its
    -- ASCII (punycode) form.
    email text not null unique check (length(email) <= 254),
    created_at timestamptz not null
);

create table sign_in_links (
    token_hash text primary key,       -- hex SHA-256 of the emailed token
    email text not null,               -- normalised; the account is created from it on first use
    binding_hash text not null,        -- hex SHA-256 of the requesting browser's binding value
    created_at timestamptz not null,
    expires_at timestamptz not null,
    used_at timestamptz,
    failed_confirmations int not null default 0
);
create index sign_in_links_email on sign_in_links (email, created_at);

create table sessions (
    id uuid primary key default gen_random_uuid(),  -- public id, for listing and revoking
    account_id bigint not null references accounts (id) on delete cascade,
    token_hash text not null unique,                -- hex SHA-256 of the cookie's token
    created_at timestamptz not null,                -- the sign-in; "fresh" is measured from it
    last_seen_at timestamptz not null,
    expires_at timestamptz not null
);
create index sessions_account on sessions (account_id);

create table account_services (
    id uuid primary key default gen_random_uuid(),
    account_id bigint not null references accounts (id) on delete cascade,
    catalog_key text,                  -- a catalog organization or product
    name text,                         -- free text the catalog does not know
    created_at timestamptz not null,
    added_order bigint generated always as identity,  -- keeps the order they were added in
    check ((catalog_key is null) <> (name is null)),
    check (name is null or length(name) <= 100)
);
create unique index account_services_key on account_services (account_id, catalog_key)
    where catalog_key is not null;
create unique index account_services_name on account_services (account_id, lower(name))
    where name is not null;
