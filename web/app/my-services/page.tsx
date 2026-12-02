// PLUMBING (#24): a bare, unstyled My services page that proves the account API end to end:
// the reader's services, adding and removing them, the curated feed (incidents involving them),
// their sessions, signing out, export and deletion. The design session (#23) replaces it.
// Everything here is about one reader, so it is rendered at request time (inside Suspense,
// reading the session cookie) and never cached.
import type { Metadata } from "next";
import { Suspense } from "react";

import {
  accountApi,
  currentSession,
  type Account,
  type Service,
  type SessionRow,
} from "@/lib/account";
import type { EventPage } from "@/lib/api";

import { ImportWatchlist } from "./import-watchlist";

export const metadata: Metadata = {
  title: "My services · Compromised",
  robots: { index: false },
};

const ERRORS: Record<string, string> = {
  service: "That is not a service we can add. Choose one from the list, or type its name.",
  import: "The watch list could not be added.",
  fresh: "For this, sign in again first (it needs a sign-in in the last 10 minutes).",
};

export default function MyServicesPage({ searchParams }: PageProps<"/my-services">) {
  return (
    <main style={{ padding: 16, maxWidth: 720 }}>
      <p>
        <strong>Plumbing page</strong> for the account flow, to be replaced by the designed
        screen.
      </p>
      <h1>My services</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <Signed searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Signed({ searchParams }: Pick<PageProps<"/my-services">, "searchParams">) {
  const params = await searchParams;
  const session = await currentSession();
  const me = session ? await accountApi("/v1/account", { session }) : null;
  if (!me || me.status !== 200) {
    return (
      <p>
        You are not signed in. <a href="/sign-in">Sign in</a> to choose the services you use.
      </p>
    );
  }
  const account = me.body as Account;
  const cursor = typeof params.cursor === "string" ? params.cursor : null;
  const [services, feed, sessions] = await Promise.all([
    accountApi("/v1/account/services", { session }),
    accountApi(`/v1/account/feed${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, {
      session,
    }),
    accountApi("/v1/account/sessions", { session }),
  ]);
  const list = (services.body as { services: Service[] }).services;
  const page = feed.status === 200 ? (feed.body as EventPage) : { events: [], next_cursor: null };
  const rows = (sessions.body as { sessions: SessionRow[] }).sessions;
  const csrf = account.csrf_token;
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;

  return (
    <>
      <p>
        Signed in as <span data-testid="account-email">{account.email}</span>.
      </p>
      {error ? <p role="alert">{error}</p> : null}
      {params.new ? <ImportWatchlist csrf={csrf} /> : null}

      <h2>Your services</h2>
      {list.length === 0 ? <p>None yet.</p> : null}
      <ul aria-label="Your services">
        {list.map((s) => (
          <li key={s.id}>
            {s.name}{" "}
            <form method="post" action="/api/account/remove-service" style={{ display: "inline" }}>
              <input type="hidden" name="csrf" value={csrf} />
              <input type="hidden" name="id" value={s.id} />
              <button type="submit" aria-label={`Remove ${s.name}`}>
                Remove
              </button>
            </form>
          </li>
        ))}
      </ul>
      <form method="post" action="/api/account/add-service">
        <input type="hidden" name="csrf" value={csrf} />
        <label htmlFor="service-name">Add a service</label>{" "}
        <input id="service-name" name="name" required maxLength={100} />{" "}
        <button type="submit">Add</button>
      </form>

      <h2>Incidents involving your services</h2>
      {page.events.length === 0 ? <p>No reported incidents involve your services.</p> : null}
      <ul aria-label="Incidents involving your services">
        {page.events.map((e) => (
          <li key={e.id}>
            <a href={`/events/${e.id}`}>{e.title}</a> ({e.affected_organization})
          </li>
        ))}
      </ul>
      {page.next_cursor ? (
        <a href={`/my-services?cursor=${encodeURIComponent(page.next_cursor)}`}>Older</a>
      ) : null}

      <h2>Where you are signed in</h2>
      <ul aria-label="Sessions">
        {rows.map((r) => (
          <li key={r.id}>
            Signed in {r.created_at}, last used {r.last_seen_at}
            {r.current ? " (this browser)" : ""}{" "}
            <form method="post" action="/api/account/end-session" style={{ display: "inline" }}>
              <input type="hidden" name="csrf" value={csrf} />
              <input type="hidden" name="id" value={r.id} />
              <button type="submit">Sign out there</button>
            </form>
          </li>
        ))}
      </ul>
      <form method="post" action="/api/account/sign-out">
        <input type="hidden" name="csrf" value={csrf} />
        <button type="submit">Sign out</button>
      </form>

      <h2>Your data</h2>
      <form method="post" action="/api/account/export">
        <input type="hidden" name="csrf" value={csrf} />
        <button type="submit">Download my data</button>
      </form>
      <form method="post" action="/api/account/delete">
        <input type="hidden" name="csrf" value={csrf} />
        <button type="submit">Delete my account</button>
      </form>
    </>
  );
}
