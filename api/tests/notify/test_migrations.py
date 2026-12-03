"""The email and teams migrations (020 onward) apply cleanly on top of a database at 016 that
already holds accounts and incidents, keep that data, and a second run applies nothing."""

from importlib import resources

import psycopg
import pytest

from compromised import storage
from tests.conftest import TEST_DATABASE_URL

NAME = "compromised_test_migrations_email"


@pytest.fixture
def scratch_url():
    with psycopg.connect(TEST_DATABASE_URL, autocommit=True) as admin:
        admin.execute(f"drop database if exists {NAME}")
        admin.execute(f"create database {NAME}")
    yield TEST_DATABASE_URL.split("?")[0].rsplit("/", 1)[0] + f"/{NAME}"
    with psycopg.connect(TEST_DATABASE_URL, autocommit=True) as admin:
        admin.execute(f"drop database if exists {NAME} with (force)")


def files():
    folder = resources.files(storage.__name__).joinpath("migrations")
    return sorted((f for f in folder.iterdir() if f.name.endswith(".sql")), key=lambda f: f.name)


def test_020_onward_apply_on_top_of_016_with_data_in_place(scratch_url):
    with psycopg.connect(scratch_url) as conn:
        conn.execute(
            "create table schema_migrations (version text primary key,"
            " applied_at timestamptz not null default now())"
        )
        for f in files():
            if f.name > "016_z":
                break
            conn.execute(f.read_text())
            conn.execute("insert into schema_migrations (version) values (%s)", (f.name[:-4],))
        conn.execute("insert into accounts (email, created_at) values ('a@example.com', now())")
        conn.execute(
            "insert into events (title, published_at, first_seen_at, last_updated_at)"
            " values ('t', now(), now(), now())"
        )
        conn.commit()

    applied = storage.migrate(scratch_url)

    assert "020_email_alerts" in applied and "021_teams" in applied
    assert all(v > "016_z" for v in applied)
    assert storage.migrate(scratch_url) == []
    with psycopg.connect(scratch_url) as conn:
        assert conn.execute("select count(*) from accounts").fetchone() == (1,)
        assert conn.execute("select count(*) from account_email").fetchone() == (0,)
        assert conn.execute("select to_regclass('team_posts') is not null").fetchone() == (True,)
