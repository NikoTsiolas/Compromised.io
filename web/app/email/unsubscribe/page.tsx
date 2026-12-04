// Stop these emails (docs/api-email-and-teams.md): every email's own link. Opening the page
// changes nothing (mail scanners open links); only the button does, by posting the signed token.
import type { Metadata } from "next";
import { Suspense } from "react";

import { primary } from "@/components/log/controls";
import { AppShell } from "@/components/shell/app-shell";

export const metadata: Metadata = { title: "Stop these emails · Compromised", robots: { index: false } };

const WHAT: Record<string, string> = {
  alerts: "alerts about your services",
  digest: "your weekly email",
  team_digest: "the weekly email",
};

export default function Unsubscribe({ searchParams }: PageProps<"/email/unsubscribe">) {
  return (
    <AppShell>
      <Suspense fallback={null}>
        <Body searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function Body({ searchParams }: Pick<PageProps<"/email/unsubscribe">, "searchParams">) {
  const q = await searchParams;
  const one = (k: string) => (typeof q[k] === "string" ? (q[k] as string) : null);
  const done = one("done");
  const team = one("team");
  const token = one("token");
  return (
    <section className="max-w-[60ch] py-6" aria-labelledby="unsub-title" data-slot="unsubscribe">
      <h1 id="unsub-title" className="text-[1.875rem] leading-9 font-semibold tracking-[-0.02em] text-ink">
        {done ? "Done" : "Stop these emails"}
      </h1>
      {done ? (
        <p className="mt-3 text-[1.0625rem] leading-[1.625rem] text-ink-2" role="status">
          We won&rsquo;t send you {WHAT[done] ?? "these emails"}
          {team ? ` from ${team}` : ""} again.
        </p>
      ) : one("error") || !token ? (
        <p className="mt-3 text-[1.0625rem] leading-[1.625rem] text-ink-2" role="alert">
          This link is not valid. Use the link at the foot of the email itself.
        </p>
      ) : (
        <form method="post" action="/email/unsubscribe" className="mt-5 flex flex-col items-start gap-3">
          <input type="hidden" name="token" value={token} />
          <p className="text-[1.0625rem] leading-[1.625rem] text-ink-2">Press the button and we will stop sending this kind of email to this address.</p>
          <button type="submit" className={primary}>
            Stop these emails
          </button>
        </form>
      )}
    </section>
  );
}
