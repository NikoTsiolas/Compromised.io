// One team (v1, #27; mocks i1 and i2, docs/api-email-and-teams.md): its tools at a glance with the
// most pressing verdict among each one's incidents in the last 30 days, the incidents that name
// them, and, for its owners, where incidents are posted, the colleagues' weekly email and who is
// in it. Everything that changes is a plain form post to /api/teams/<action>. The mocks' tinted
// tiles and panels are left out (the owner's rule of 2026-12-02): states are verdict tags.
// Nothing here says the company was affected, and nothing records who read or ticked what.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { X } from "lucide-react";

import { CompanyAvatar } from "@/components/feed/company-avatar";
import { LocalTime } from "@/components/feed/local-time";
import { VerdictTag } from "@/components/incident/verdict-tag";
import { VERDICT } from "@/lib/incident";
import { command, field } from "@/components/log/controls";
import { AppShell } from "@/components/shell/app-shell";
import { accountApi } from "@/lib/account";
import { getCatalogNames, type VerdictLevel } from "@/lib/api";
import { resolveLogo } from "@/lib/logos";
import { signedIn, type Team, type TeamSummary } from "@/lib/teams";

export const metadata: Metadata = { title: "Team · Compromised", robots: { index: false } };

const ORDER: (VerdictLevel | "none")[] = ["act_now", "worth_checking", "not_enough_known", "no_action", "none"];
const DONE: Record<string, string> = {
  created: "Your team is made. Add the tools the company uses.",
  tool: "Tool added.",
  removed: "Removed.",
  channel: "Channel connected. Send a test post to check it.",
  tested: "Test post sent. Check the channel.",
  enabled: "Channel switched back on.",
  invited: "Invitation sent. They will get one email and nothing more unless they confirm.",
};
const link = "text-ink underline decoration-rule underline-offset-4 hover:decoration-ink";

export default function TeamPage({ params, searchParams }: PageProps<"/teams/[id]">) {
  return (
    <AppShell current="teams">
      <Suspense fallback={null}>
        <TeamView params={params} searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function TeamView({ params, searchParams }: Pick<PageProps<"/teams/[id]">, "params" | "searchParams">) {
  await connection();
  const { id } = await params;
  const q = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await signedIn();
  if (!me)
    return (
      <p className="py-10 text-[1.0625rem] text-ink-2">
        <Link href="/sign-in" className={link}>
          Sign in
        </Link>{" "}
        to see this team.
      </p>
    );
  const answer = await accountApi(`/v1/teams/${id}`, { session: me.session }).catch(() => null);
  if (answer?.status !== 200) notFound();
  const team = answer.body as Team;
  const owner = team.role === "owner";
  const [summary, catalog] = await Promise.all([
    owner ? accountApi(`/v1/teams/${id}/summary?days=30`, { session: me.session }).catch(() => null) : null,
    owner ? getCatalogNames().catch(() => ({ names: [] })) : { names: [] },
  ]);
  const s = summary?.status === 200 ? (summary.body as TeamSummary) : null;
  const error = typeof q.error === "string" ? q.error : null;
  const done = typeof q.done === "string" ? DONE[q.done] : undefined;
  const hidden = (
    <>
      <input type="hidden" name="csrf" value={me.csrf} />
      <input type="hidden" name="team" value={team.id} />
    </>
  );
  const posts = team.channels.filter((c) => c.status === "active").map((c) => c.label);
  const you = team.members.find((m) => m.you);

  return (
    <article aria-labelledby="team-title" className="flex flex-col" data-slot="team">
      <header>
        <h1 id="team-title" className="text-[2.125rem] leading-10 font-semibold tracking-[-0.025em] text-ink sm:text-[2.75rem] sm:leading-[3.125rem]">
          {team.name}
        </h1>
        <p className="mt-2 text-[1rem] leading-6 text-ink-2">
          {owner ? "You run this team" : "Your team"} · {team.members.length} {team.members.length === 1 ? "person" : "people"}
          {posts.length > 0 && ` · posts to ${posts.join(" and ")}`}
        </p>
        {(error || done) && (
          <p role={error ? "alert" : "status"} className={`mt-4 text-[0.9375rem] leading-[1.375rem] ${error ? "text-red-ink" : "text-ink-2"}`} data-slot="team-said">
            {error ?? done}
          </p>
        )}
      </header>

      <div className="mt-10 grid grid-cols-1 gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
        <div className="flex min-w-0 flex-col gap-12">
          <Part id="tools" title="Your tools at a glance" aside={`${team.tools.length} of ${team.tool_limit}`}>
            {s && (
              <p className="mb-4 text-[0.9375rem] leading-[1.375rem] text-ink-3">
                {s.total === 0
                  ? "No incident in our log named one of them in the last 30 days."
                  : `${s.total} ${s.total === 1 ? "incident" : "incidents"} in our log named one of them in the last 30 days. None of this means your company was affected.`}
              </p>
            )}
            {team.tools.length ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(190px,1fr))]" aria-label="Tools">
                {team.tools.map((t) => {
                  const row = s?.by_tool.find((b) => b.tool_id === t.id);
                  const worst = row ? ORDER.find((l) => row.by_verdict[l] > 0) : undefined;
                  return (
                    <li key={t.id} className="relative flex min-w-0 flex-col gap-3 rounded-[12px] border border-rule bg-raised p-3.5" data-slot="tool">
                      <span className="flex min-w-0 items-center gap-2.5 pr-7">
                        <CompanyAvatar organization={t.name} logo={resolveLogo(t.logo_key, null, t.name)} size="sm" />
                        <span className="truncate text-[0.9375rem] leading-5 font-medium text-ink">{t.name}</span>
                      </span>
                      {worst && worst !== "none" ? (
                        <VerdictTag level={worst} />
                      ) : (
                        <span className="text-[0.8125rem] leading-[1.125rem] text-ink-3">{row ? `${row.total} without a verdict` : "No incidents in 30 days"}</span>
                      )}
                      {owner && (
                        <form method="post" action="/api/teams/remove-tool" className="absolute top-2 right-2">
                          {hidden}
                          <input type="hidden" name="tool" value={t.id} />
                          <button type="submit" aria-label={`Remove ${t.name}`} className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-surface hover:text-ink">
                            <X aria-hidden className="size-4" />
                          </button>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-[1rem] leading-6 text-ink-2">No tools yet. Add the apps and services the company uses.</p>
            )}
            {owner && (
              <form method="post" action="/api/teams/add-tool" className="mt-4 flex flex-wrap gap-2" data-slot="add-tool">
                {hidden}
                <label htmlFor="tool-name" className="sr-only">
                  Add a tool
                </label>
                <input id="tool-name" name="name" list="tool-names" required maxLength={100} placeholder="Add a tool, for example Microsoft 365" className={`${field} w-80 max-w-full`} />
                <datalist id="tool-names">
                  {catalog.names.map((n) => (
                    <option key={n.key ?? n.name} value={n.name} />
                  ))}
                </datalist>
                <button type="submit" className={command}>
                  Add
                </button>
              </form>
            )}
          </Part>

          {s && (
            <Part id="affect" title="Could affect your tools" aside={s.total > s.incidents.length ? `${s.incidents.length} of ${s.total}` : undefined}>
              {s.incidents.length ? (
                <ul className="flex flex-col" aria-label="Incidents naming your tools">
                  {/* most urgent first, then newest (round 3: the one Act now was last) */}
                  {[...s.incidents]
                    .sort((a, b) => ORDER.indexOf(a.verdict ?? "none") - ORDER.indexOf(b.verdict ?? "none") || b.published_at.localeCompare(a.published_at))
                    .map((i) => (
                    // Led by the team's own tool and what it means, the story second: a register
                    // of what touches the company, not a list of headlines (round 3 audit).
                    <li key={i.id} className="grid grid-cols-[32px_minmax(0,1fr)] gap-x-3 border-t border-rule py-4 first:border-t-0 first:pt-0" data-slot="affect-row">
                      {(() => {
                        const tool = team.tools.find((t) => t.name === i.tools[0]);
                        return <CompanyAvatar organization={i.tools[0] ?? ""} logo={resolveLogo(tool?.logo_key ?? null, null, i.tools[0] ?? "")} size="sm" />;
                      })()}
                      <div className="flex min-w-0 flex-col gap-1">
                        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="text-[0.9375rem] leading-5 font-bold text-ink">{i.tools.join(", ")}</span>
                          {i.verdict && <VerdictTag level={i.verdict} />}
                        </p>
                        <Link href={`/events/${i.id}`} className="text-[0.9375rem] leading-[1.375rem] text-ink hover:underline hover:underline-offset-4">
                          {i.headline}
                        </Link>
                        <span className="text-[0.8125rem] leading-[1.125rem] text-ink-3">
                          <LocalTime iso={i.published_at} style="day" />
                        </span>
                      </div>
                    </li>
                    ))}
                </ul>
              ) : (
                <p className="text-[1rem] leading-6 text-ink-2">Nothing in the last 30 days.</p>
              )}
            </Part>
          )}
          {/* the weekly email and the people beside each other under the incidents, so the main
              column does not end while the side one runs on (the audit's empty space) */}
          <div className="grid grid-cols-1 gap-x-12 gap-y-10 border-t border-rule pt-8 sm:grid-cols-2">
          {owner && (
            <Side id="recipients" title="Colleagues' weekly email">
              <p className="text-[0.875rem] leading-[1.3125rem] text-ink-3">
                On Mondays, the week&rsquo;s incidents naming your tools. Each address gets one email asking them to confirm, and nothing else
                until they do.
              </p>
              {team.recipients.length > 0 && (
                <ul className="mt-3 flex flex-col" aria-label="Weekly email">
                  {team.recipients.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 border-t border-rule py-2.5 first:border-t-0">
                      <span className="min-w-0 flex-1 truncate text-[0.875rem] leading-5 text-ink">{r.email}</span>
                      <span className="text-[0.8125rem] text-ink-3">{r.status === "confirmed" ? "Confirmed" : "Invited"}</span>
                      <form method="post" action="/api/teams/remove-recipient">
                        {hidden}
                        <input type="hidden" name="recipient" value={r.id} />
                        <button type="submit" aria-label={`Remove ${r.email}`} className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-surface hover:text-ink">
                          <X aria-hidden className="size-4" />
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
              <form method="post" action="/api/teams/invite" className="mt-3 flex flex-wrap gap-2" data-slot="invite">
                {hidden}
                <input name="email" type="email" required autoComplete="off" placeholder="colleague@company.com" aria-label="Colleague's email address" className={`${field} min-w-0 flex-1`} />
                <button type="submit" className={command}>
                  Invite
                </button>
              </form>
            </Side>
          )}

          <Side id="people" title="People">
            <ul className="flex flex-col" aria-label="Members">
              {team.members.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 border-t border-rule py-2.5 text-[0.875rem] leading-5 first:border-t-0">
                  <span className="min-w-0 truncate text-ink">{m.you ? "You" : (m.email ?? "A member")}</span>
                  <span className="text-ink-3">{m.role === "owner" ? "Runs it" : "Member"}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[0.8125rem] leading-[1.125rem] text-ink-3">You see who joined. Nobody sees what anyone read, ticked or reacted to.</p>
            {you && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Act action="leave" hidden={hidden} name="member" value={you.id} label="Leave the team" />
                {owner && (
                  <details className="w-full" data-slot="delete-team">
                    <summary className={`${command} inline-flex cursor-pointer list-none`}>Delete the team</summary>
                    <form method="post" action="/api/teams/delete" className="mt-3 flex flex-col gap-2">
                      {hidden}
                      <label className="flex items-start gap-2 text-[0.875rem] leading-5 text-ink-2">
                        <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 size-4 accent-(--c-ink)" />
                        Delete {team.name}, its tools, channels and weekly email list. This cannot be undone.
                      </label>
                      <button type="submit" className={`${command} self-start text-red-ink`}>
                        Delete it
                      </button>
                    </form>
                  </details>
                )}
              </div>
            )}
          </Side>
          </div>
        </div>

        <aside aria-label="About this team" className="flex min-w-0 flex-col gap-10">
          {owner && (
            <Side id="channels" title="Where we post">
              <p className="text-[0.875rem] leading-[1.3125rem] text-ink-3">
                One message per incident that names your tools, only when we say Act now or Worth checking. At most 3 channels.
              </p>
              {team.channels.length > 0 && (
                <ul className="mt-3 flex flex-col" aria-label="Channels">
                  {team.channels.map((c) => (
                    <li key={c.id} className="flex flex-col gap-2 border-t border-rule py-3 first:border-t-0" data-slot="channel">
                      <span className="text-[0.9375rem] leading-5 font-medium text-ink">
                        {c.label} <span className="font-normal text-ink-3">· {c.kind === "slack" ? "Slack" : "Microsoft Teams"}</span>
                      </span>
                      <span className="text-[0.8125rem] leading-[1.125rem] text-ink-3">
                        {c.status === "active" ? (c.last_posted_at ? "Last post " : "No posts yet") : (c.disabled_reason ?? "Switched off")}
                        {c.status === "active" && c.last_posted_at && <LocalTime iso={c.last_posted_at} style="day" />} · {c.url_hint}
                      </span>
                      <span className="flex flex-wrap gap-2">
                        <Act action="test-channel" hidden={hidden} name="channel" value={c.id} label="Send a test post" />
                        {c.status !== "active" && <Act action="enable-channel" hidden={hidden} name="channel" value={c.id} label="Switch back on" />}
                        <Act action="remove-channel" hidden={hidden} name="channel" value={c.id} label="Remove" />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {team.channels.length < 3 && (
                <form method="post" action="/api/teams/add-channel" className="mt-4 flex flex-col gap-2" data-slot="add-channel">
                  {hidden}
                  <fieldset className="flex flex-col gap-2">
                    <legend className="mb-1 text-[0.8125rem] leading-[1.125rem] font-medium text-ink-2">Connect a channel</legend>
                    <div className="flex gap-2">
                      {[
                        { value: "slack", label: "Slack" },
                        { value: "teams", label: "Microsoft Teams" },
                      ].map((k, i) => (
                        <label key={k.value} className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-rule text-[0.875rem] font-medium text-ink has-checked:border-ink has-checked:bg-raised">
                          <input type="radio" name="kind" value={k.value} defaultChecked={i === 0} className="sr-only" />
                          {k.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <input name="url" required type="url" inputMode="url" placeholder="The webhook address it gave you" aria-label="Webhook address" className={field} />
                  <input name="label" maxLength={60} placeholder="Its name, for example IT alerts" aria-label="Channel name" className={field} />
                  <button type="submit" className={`${command} self-start`}>
                    Connect
                  </button>
                  <p className="text-[0.8125rem] leading-[1.125rem] text-ink-3">The address is kept encrypted and never shown again.</p>
                  <details className="text-[0.8125rem] leading-[1.125rem] text-ink-2">
                    <summary className="cursor-pointer text-ink-3 hover:text-ink">Where to find the address</summary>
                    <p className="mt-2">
                      Slack: add the Incoming Webhooks app to the channel and copy its Webhook URL, which starts https://hooks.slack.com/.
                    </p>
                    <p className="mt-1">
                      Microsoft Teams: in the channel, add the Workflows app&rsquo;s &ldquo;Post to a channel when a webhook request is received&rdquo; and
                      copy the address it gives you.
                    </p>
                  </details>
                  <PostPreview summary={s} levels={team.delivery.chat_levels} fallbackTool={team.tools[0]?.name} />
                </form>
              )}
            </Side>
          )}

        </aside>
      </div>
    </article>
  );
}

function Part({ id, title, aside, children }: { id: string; title: string; aside?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} data-section={id}>
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 id={`${id}-title`} className="text-[1.375rem] leading-7 font-semibold tracking-[-0.015em] text-ink">
          {title}
        </h2>
        {aside && <span className="text-[0.875rem] text-ink-3 tabular">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function Side({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className="border-t border-rule pt-5 first:border-t-0 first:pt-0" data-section={id}>
      <h2 id={`${id}-title`} className="mb-2 text-[1.0625rem] leading-6 font-semibold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Act({ action, hidden, name, value, label }: { action: string; hidden: ReactNode; name: string; value: string; label: string }) {
  return (
    <form method="post" action={`/api/teams/${action}`}>
      {hidden}
      <input type="hidden" name={name} value={value} />
      <button type="submit" className={command}>
        {label}
      </button>
    </form>
  );
}

/** A channel post as it will look, from a real incident at a level the team posts, and how many
 * to expect at the last 30 days' rate (round 4 audit: the sample said "Act now" over a Worth
 * checking incident). With no such incident, an example that says it is one. */
function PostPreview({ summary, levels, fallbackTool }: { summary: TeamSummary | null; levels: VerdictLevel[]; fallbackTool?: string }) {
  const real = summary
    ? [...summary.incidents]
        .filter((i) => i.verdict && levels.includes(i.verdict))
        .sort((a, b) => ORDER.indexOf(a.verdict!) - ORDER.indexOf(b.verdict!))[0]
    : undefined;
  const posted = summary ? levels.reduce((sum, l) => sum + (summary.by_verdict[l] ?? 0), 0) : null;
  const perWeek = summary && posted !== null ? (posted * 7) / summary.period.days : null;
  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-[12px] border border-rule p-3 text-[0.8125rem] leading-[1.125rem]" data-slot="post-preview">
        <p className="text-ink-3">{real ? "A post looks like this:" : "A post looks like this (an example, not a real incident):"}</p>
        <p className="mt-1.5 font-bold text-ink">
          {real ? VERDICT[real.verdict!].label : "Act now"} · {real?.headline ?? "Acme Payroll confirms breach of customer database"}
        </p>
        <p className="text-ink-2">Your tool: {real?.tools[0] ?? fallbackTool ?? "Acme Payroll"}</p>
        <p className="text-ink-2 underline decoration-rule underline-offset-4">Open on Compromised</p>
      </div>
      {perWeek !== null && (
        <p className="text-[0.8125rem] leading-[1.125rem] text-ink-2" data-slot="post-rate">
          {posted === 0
            ? `No posts in the last ${summary!.period.days} days at your settings.`
            : perWeek < 1
              ? `About ${Math.max(1, Math.round((posted! * 30) / summary!.period.days))} a month at the last ${summary!.period.days} days' rate.`
              : `About ${Math.round(perWeek)} ${Math.round(perWeek) === 1 ? "post" : "posts"} a week at the last ${summary!.period.days} days' rate.`}
        </p>
      )}
    </div>
  );
}
