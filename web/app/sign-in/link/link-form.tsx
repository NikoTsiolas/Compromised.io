"use client";

// Reads the sign-in token from the fragment and posts it (PLUMBING, #24). When the link was
// opened in a browser other than the one that asked for it, the server sends the reader back
// here with ?confirm=1 and they type the address the link was sent to.
import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function readLocation(): string {
  return `${window.location.search}|${window.location.hash}`;
}

export function LinkForm() {
  const where = useSyncExternalStore(subscribe, readLocation, () => "|");
  const [search, hash] = where.split("|");
  const token = new URLSearchParams(hash.replace(/^#/, "")).get("token") ?? "";
  const query = new URLSearchParams(search);
  const confirm = query.get("confirm") === "1";
  const wrong = query.get("wrong") === "1";

  if (where === "|") return <p>Loading…</p>;
  if (!token) return <p>This page needs the link from your sign-in email.</p>;
  return (
    <form method="post" action="/api/account/open-link">
      <input type="hidden" name="token" value={token} />
      {confirm ? (
        <>
          <p>
            This link was asked for in a different browser. To sign in here, type the email address
            it was sent to.
          </p>
          {wrong ? <p role="alert">That is not the address this link was sent to.</p> : null}
          <label htmlFor="email">Email address</label>{" "}
          <input id="email" name="email" type="email" autoComplete="email" required />{" "}
        </>
      ) : null}
      <button type="submit">Sign in</button>
    </form>
  );
}
