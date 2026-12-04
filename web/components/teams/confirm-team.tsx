"use client";
// Reads the invitation token from the fragment and posts it on the reader's press (app/teams/confirm).
import Link from "next/link";
import { useEffect, useState } from "react";

import { primary } from "@/components/log/controls";

type Answer = { team: { name: string }; weekly_email: boolean; member: boolean };

export function ConfirmTeam({ csrf }: { csrf: string | null }) {
  const [token, setToken] = useState<string | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the fragment is known only in the browser
    setToken(new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
  }, []);
  const go = async () => {
    const r = await fetch("/api/teams-confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, csrf }) }).catch(() => null);
    const body = (await r?.json().catch(() => null)) as (Answer & { detail?: string }) | null;
    if (r?.ok && body) setAnswer(body);
    else setError(body?.detail ?? "This link is not valid. It works once, for 14 days.");
  };
  return (
    <section className="max-w-[60ch] py-6" aria-labelledby="confirm-title" data-slot="confirm-team">
      <h1 id="confirm-title" className="text-[1.875rem] leading-9 font-semibold tracking-[-0.02em] text-ink">
        {answer ? "Confirmed" : "Confirm the weekly email"}
      </h1>
      {answer ? (
        <p role="status" className="mt-3 text-[1.0625rem] leading-[1.625rem] text-ink-2">
          You will get {answer.team.name}&rsquo;s weekly email on Mondays: the week&rsquo;s incidents naming the tools it uses. Each email has a link to
          stop it.{" "}
          {answer.member ? (
            "You are also a member of the team now."
          ) : (
            <>
              <Link href="/sign-in" className="text-ink underline decoration-rule underline-offset-4">
                Sign in
              </Link>{" "}
              with this address to see the team&rsquo;s page.
            </>
          )}
        </p>
      ) : (
        <>
          <p className="mt-3 text-[1.0625rem] leading-[1.625rem] text-ink-2">
            Someone at your workplace asked us to send this address a weekly email about security incidents involving the tools your company
            uses. Nothing is sent unless you confirm.
          </p>
          <button type="button" onClick={go} disabled={!token} className={`${primary} mt-5`}>
            Confirm
          </button>
          {(error || token === "") && (
            <p role="alert" className="mt-3 text-[0.9375rem] leading-[1.375rem] text-red-ink">
              {error ?? "This link is not valid. Use the link in the invitation email itself."}
            </p>
          )}
        </>
      )}
    </section>
  );
}
