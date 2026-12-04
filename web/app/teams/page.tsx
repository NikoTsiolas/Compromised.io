// Your teams (v1, #27; mock i1's way in): the teams this account belongs to, and making one. A team
// is a company's shared list of tools, the chat channels its incidents are posted to, and the
// colleagues who confirmed a weekly email. Nothing records who read or ticked what.
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { command, field, primary } from "@/components/log/controls";
import { AppShell } from "@/components/shell/app-shell";
import { accountApi } from "@/lib/account";
import { signedIn, type TeamRow } from "@/lib/teams";

export const metadata: Metadata = { title: "Teams · Compromised", robots: { index: false } };

const DONE: Record<string, string> = { left: "You left the team.", deleted: "The team was deleted." };

export default function TeamsPage({ searchParams }: PageProps<"/teams">) {
  return (
    <AppShell current="teams">
      <Suspense fallback={null}>
        <Teams searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function Teams({ searchParams }: Pick<PageProps<"/teams">, "searchParams">) {
  await connection();
  const q = await searchParams;
  const me = await signedIn();
  const title = (
    <h1 className="text-[2.125rem] leading-10 font-semibold tracking-[-0.025em] text-ink sm:text-[2.75rem] sm:leading-[3.125rem]">Teams</h1>
  );
  const what = (
    <p className="mt-3 max-w-[64ch] text-[1.0625rem] leading-[1.625rem] text-ink-2">
      For a workplace: a shared list of the tools your company uses, their incidents posted to your Slack or Microsoft Teams channel, and a
      weekly email for colleagues who confirm it themselves. You see who joined, never what anyone read or ticked.
    </p>
  );
  if (!me)
    return (
      <section data-slot="teams-signed-out">
        {title}
        {what}
        <Link href="/sign-in" className={`${primary} mt-6`}>
          Sign in to make a team
        </Link>
      </section>
    );
  const answer = await accountApi("/v1/teams", { session: me.session }).catch(() => null);
  const teams = answer?.status === 200 ? (answer.body as { teams: TeamRow[] }).teams : [];
  const error = typeof q.error === "string" ? q.error : null;
  const done = typeof q.done === "string" ? DONE[q.done] : undefined;
  return (
    <section data-slot="teams">
      {title}
      {what}
      {(error || done) && (
        <p role={error ? "alert" : "status"} className={`mt-4 text-[0.9375rem] leading-[1.375rem] ${error ? "text-red-ink" : "text-ink-2"}`}>
          {error ?? done}
        </p>
      )}
      {teams.length > 0 && (
        <ul aria-label="Your teams" className="mt-8 grid max-w-[880px] grid-cols-1 gap-3 sm:grid-cols-2">
          {teams.map((t) => (
            <li key={t.id}>
              <Link href={`/teams/${t.id}`} className="group flex flex-col gap-1 border-t border-rule pt-4">
                <span className="text-[1.0625rem] leading-6 font-semibold text-ink group-hover:underline group-hover:underline-offset-4">{t.name}</span>
                <span className="text-[0.875rem] leading-5 text-ink-3">
                  {t.role === "owner" ? "You run it" : "You are a member"} · {t.members} {t.members === 1 ? "person" : "people"} · {t.tools}{" "}
                  {t.tools === 1 ? "tool" : "tools"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <form method="post" action="/api/teams/create" className="mt-10 flex max-w-[640px] flex-col gap-2 border-t border-rule pt-6" data-slot="create-team">
        <input type="hidden" name="csrf" value={me.csrf} />
        <label htmlFor="team-name" className="text-[1.0625rem] leading-6 font-bold text-ink">
          Make a team
        </label>
        <p className="text-[0.875rem] leading-5 text-ink-3">Use the company&rsquo;s name, without a web address. You can add its tools next.</p>
        <div className="mt-1 flex flex-wrap gap-2">
          <input id="team-name" name="name" required maxLength={60} placeholder="For example, Riverside Dental" className={`${field} w-72 max-w-full`} />
          <button type="submit" className={command}>
            Make the team
          </button>
        </div>
      </form>
    </section>
  );
}
