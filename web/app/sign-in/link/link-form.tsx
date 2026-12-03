"use client";

// Reads the sign-in token from the fragment and posts it (#24). When the link was
// opened in a browser other than the one that asked for it, the server sends the reader back
// here with ?confirm=1 and they type the address the link was sent to.
import Link from "next/link";
import { useSyncExternalStore } from "react";

import { command, field } from "@/components/log/controls";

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

  if (where === "|") return <p className="min-h-[27px]" />;
  if (!token) {
    return (
      <>
        <p>This page needs the link from your sign-in email.</p>
        <p>
          <Link href="/sign-in" className="text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
            Ask for a new link
          </Link>
        </p>
      </>
    );
  }
  return (
    <form method="post" action="/api/account/open-link" className="flex max-w-[420px] flex-col gap-2">
      <input type="hidden" name="token" value={token} />
      {confirm ? (
        <>
          <p>
            This link was asked for in a different browser. To sign in here, type the email address
            it was sent to.
          </p>
          {wrong ? (
            <p role="alert" className="text-[0.9375rem] leading-[1.375rem] text-red-ink">
              That is not the address this link was sent to.
            </p>
          ) : null}
          <label htmlFor="email" className="mt-2 text-[0.9375rem] leading-5 font-bold text-ink">
            Email address
          </label>
          <input id="email" name="email" type="email" autoComplete="email" required className={field} />
        </>
      ) : (
        <p>Press Sign in to finish. The link works once.</p>
      )}
      <button type="submit" className={`${command} mt-3 self-start`}>
        Sign in
      </button>
    </form>
  );
}
