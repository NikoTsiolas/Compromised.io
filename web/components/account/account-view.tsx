// My services, signed in (#24, designed for #23): the curated feed. The reader's services as
// pills they can remove, a field to add one (a catalog name suggested as they type, or any name),
// then the incidents involving them as the first page's cards, then the account itself: where
// it is signed in, sign out, download, delete. Every change is a plain form post to
// /api/account/<action> carrying the page's forgery token, so it works without script.
import Link from "next/link";
import { X } from "lucide-react";

import { command, field } from "@/components/log/controls";
import { PostCard } from "@/components/posts/home-posts";
import { LocalTime } from "@/components/feed/local-time";
import type { Account, Service, SessionRow } from "@/lib/account";
import type { FeedItem } from "@/lib/feed";

import { ImportWatchlist } from "./import-watchlist";

const PROBLEMS: Record<string, string> = {
  service: "That is not a service we can add. Choose one from the suggestions, or type its name.",
  import: "The watch list could not be added. Please try again.",
  fresh: "For this, sign in again first: it needs a sign-in in the last 10 minutes.",
  email: "Your email choices could not be saved. Please try again.",
  name: "That name cannot be used. Use 1 to 40 letters, digits, spaces and . ' -, and no email address or link.",
};

export type EmailPrefs = { alerts: boolean; digest: boolean; alert_levels: string[]; digest_day: string; sending: boolean };

export type ProgressService = {
  name: string;
  incidents: { id: number; headline: string; done_count: number; total: number; handled: boolean }[];
};

const link = "text-ink underline decoration-rule underline-offset-4 hover:decoration-ink";

export function AccountView({
  account,
  services,
  items,
  nextCursor,
  sessions,
  suggestions,
  problem,
  firstVisit,
  progress = [],
  email = null,
  now,
}: {
  account: Account;
  services: Service[];
  items: FeedItem[];
  nextCursor: string | null;
  sessions: SessionRow[];
  suggestions: string[];
  problem: string | null;
  firstVisit: boolean;
  /** Incidents on which the reader ticked a step, per service (GET /v1/account/progress). */
  progress?: ProgressService[];
  /** The reader's own email choices (GET /v1/account/email); null when they cannot be read. */
  email?: EmailPrefs | null;
  now?: Date;
}) {
  const csrf = account.csrf_token;
  const said = problem ? PROBLEMS[problem] : undefined;
  return (
    <div className="flex flex-col">
      <h1 className="text-[1.875rem] leading-[2.25rem] font-semibold tracking-[-0.025em] text-ink sm:text-[2.375rem] sm:leading-[2.75rem]">
        My services
      </h1>
      <p className="mt-2 max-w-[64ch] text-[1rem] leading-6 text-ink-2">
        Incidents involving the services you use, newest first. A company counts its own products:
        Microsoft keeps Windows.
      </p>
      {said && (
        <p role="alert" className="mt-4 max-w-[64ch] text-[0.9375rem] leading-[1.375rem] text-red-ink">
          {said}
        </p>
      )}
      <ImportWatchlist csrf={csrf} offered={firstVisit} />

      <section aria-labelledby="services-title" className="mt-8 flex flex-col">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="services-title" className="text-[0.9375rem] leading-5 font-semibold text-ink">
            Your services
          </h2>
          <Link href="/services" className={`${link} text-[0.875rem]`}>
            Choose from the list
          </Link>
        </div>
        {services.length === 0 && (
          <p className="mt-2 text-[0.9375rem] leading-[1.375rem] text-ink-2">None yet. Add the apps, shops and services you use.</p>
        )}
        <ul aria-label="Your services" className="mt-3 flex flex-wrap gap-2 empty:hidden">
          {services.map((s) => (
            <li key={s.id}>
              <form method="post" action="/api/account/remove-service">
                <input type="hidden" name="csrf" value={csrf} />
                <input type="hidden" name="id" value={s.id} />
                <button type="submit" className={command} aria-label={`Remove ${s.name}`}>
                  {s.name}
                  <X aria-hidden className="size-3.5 text-ink-3" strokeWidth={2} />
                </button>
              </form>
            </li>
          ))}
        </ul>
        <form method="post" action="/api/account/add-service" className="mt-5 flex max-w-[520px] flex-col gap-2">
          <input type="hidden" name="csrf" value={csrf} />
          <label htmlFor="service-name" className="text-[0.9375rem] leading-5 text-ink-2">
            Add a service
          </label>
          <div className="flex gap-2">
            <input
              id="service-name"
              name="name"
              required
              maxLength={100}
              list="service-names"
              autoComplete="off"
              placeholder="Microsoft, Ticketmaster, your bank…"
              className={field}
            />
            <button type="submit" className={`${command} h-11 flex-none`}>
              Add
            </button>
          </div>
          <datalist id="service-names">
            {suggestions.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </form>
      </section>

      {progress.some((p) => p.incidents.length) && (
        <section aria-labelledby="ticked-title" className="mt-12 flex flex-col border-t border-rule pt-10" data-slot="ticked">
          <h2 id="ticked-title" className="text-[1.375rem] leading-7 font-semibold tracking-[-0.015em] text-ink">
            Steps you have started
          </h2>
          {/* one row per incident, naming each of the reader's services it touches (round 3: an
              incident matching two services was listed twice) */}
          <ul className="mt-4 grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {Object.values(
              progress.reduce<Record<number, { i: ProgressService["incidents"][number]; names: string[] }>>((all, p) => {
                for (const i of p.incidents) (all[i.id] ??= { i, names: [] }).names.push(p.name);
                return all;
              }, {}),
            ).map(({ i, names }) => (
              <li key={i.id} className="flex flex-col gap-1 border-b border-rule py-3 text-[0.9375rem] leading-[1.375rem]">
                <Link href={`/events/${i.id}`} className={link}>
                  {i.headline}
                </Link>
                <span className="text-[0.8125rem] text-ink-3 tabular">
                  {names.join(" and ")} · {i.handled ? "Handled" : `${i.done_count} of ${i.total} done`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="feed-title" className="mt-12 flex flex-col border-t border-rule pt-10">
        <h2 id="feed-title" className="text-[1.375rem] leading-7 font-semibold tracking-[-0.015em] text-ink">
          Incidents involving your services
        </h2>
        {items.length === 0 ? (
          <p className="mt-2 max-w-[56ch] text-[1rem] leading-6 text-ink-2">
            {services.length === 0
              ? "Add a service above and its incidents show here."
              : "No reported incidents involve your services. They show here as soon as a source reports one."}
          </p>
        ) : (
          <ul
            aria-label="Incidents involving your services"
            className="mt-6 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
          >
            {items.map((item, i) => (
              <li key={item.id} className="flex min-w-0">
                <PostCard item={item} now={now} scope="yours" eager={i < 3} />
              </li>
            ))}
          </ul>
        )}
        {nextCursor && (
          <Link href={`/my-services?cursor=${encodeURIComponent(nextCursor)}`} className={`${command} mt-8 self-start`}>
            Older incidents
          </Link>
        )}
      </section>

      <section id="account" aria-labelledby="account-title" className="mt-14 flex max-w-[64ch] flex-col border-t border-rule pt-10">
        <h2 id="account-title" className="text-[1.375rem] leading-7 font-semibold tracking-[-0.015em] text-ink">
          Your account
        </h2>
        <p className="mt-2 text-[0.9375rem] leading-[1.375rem] text-ink-2">
          Signed in as <span data-testid="account-email" className="text-ink">{account.email}</span>.{" "}
          <Link href="/about#accounts" className={link}>
            What we keep
          </Link>
        </p>

        {email && (
          <>
            <h3 id="email" className="mt-8 scroll-mt-6 text-[0.9375rem] leading-5 font-semibold text-ink">
              Email
            </h3>
            <p className="mt-1 text-[0.875rem] leading-[1.3125rem] text-ink-3">
              We email you at once only when we say Act now or Worth checking about one of your services. Everything else waits for the
              weekly email, on {email.digest_day.charAt(0).toUpperCase() + email.digest_day.slice(1)}s. Both start off.
            </p>
            {!email.sending && (
              <p className="mt-1 text-[0.875rem] leading-[1.3125rem] text-ink-2" data-slot="email-off">
                Email isn&rsquo;t switched on yet. Your choice is kept for when it is.
              </p>
            )}
            <form method="post" action="/api/account/email" className="mt-3 flex flex-col gap-2" data-slot="email-prefs">
              <input type="hidden" name="csrf" value={csrf} />
              <label className="flex items-start gap-3 text-[0.9375rem] leading-[1.375rem] text-ink">
                <input type="checkbox" name="alerts" defaultChecked={email.alerts} className="mt-1 size-[18px] accent-(--c-ink)" />
                <span>
                  Alerts
                  <span className="block text-[0.8125rem] leading-[1.125rem] text-ink-3">An email when one of your services has an incident that asks something of its customers.</span>
                </span>
              </label>
              <label className="flex items-start gap-3 text-[0.9375rem] leading-[1.375rem] text-ink">
                <input type="checkbox" name="digest" defaultChecked={email.digest} className="mt-1 size-[18px] accent-(--c-ink)" />
                <span>
                  Weekly email
                  <span className="block text-[0.8125rem] leading-[1.125rem] text-ink-3">The week&rsquo;s incidents involving your services, in one email. Nothing in a quiet week.</span>
                </span>
              </label>
              <button type="submit" className={`${command} mt-1 self-start`}>
                Save email choices
              </button>
            </form>
          </>
        )}

        <h3 className="mt-8 text-[0.9375rem] leading-5 font-semibold text-ink">Teams</h3>
        <p className="mt-1 text-[0.875rem] leading-[1.3125rem] text-ink-3">
          Share a list of your company&rsquo;s tools, post their incidents to Slack or Microsoft Teams, and send colleagues a weekly email.{" "}
          <Link href="/teams" className={link}>
            Your teams
          </Link>
        </p>

        <h3 className="mt-8 text-[0.9375rem] leading-5 font-semibold text-ink">Your name on shared links</h3>
        <p className="mt-1 text-[0.875rem] leading-[1.3125rem] text-ink-3">
          When you share an incident, the link can say it is from you. Leave it empty to share without a name.
        </p>
        <form method="post" action="/api/account/display-name" className="mt-3 flex flex-wrap items-center gap-2" data-slot="display-name">
          <input type="hidden" name="csrf" value={csrf} />
          <label className="sr-only" htmlFor="display-name">
            Display name
          </label>
          <input
            id="display-name"
            name="display_name"
            defaultValue={account.display_name ?? ""}
            maxLength={40}
            autoComplete="given-name"
            placeholder="For example, Sam"
            className={`${field} w-64 max-w-full`}
          />
          <button type="submit" className={command}>
            Save name
          </button>
        </form>

        <h3 className="mt-8 text-[0.9375rem] leading-5 font-semibold text-ink">Where you are signed in</h3>
        <ul aria-label="Sessions" className="mt-2 flex flex-col">
          {sessions.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-rule py-3 text-[0.9375rem] leading-[1.375rem]">
              <span className="text-ink-2">
                {r.current ? <span className="text-ink">This browser</span> : "Another browser"}
                {" · signed in "}
                <LocalTime iso={r.created_at} style="short" className="font-mono text-[0.8125rem]" />
                {" · last used "}
                <LocalTime iso={r.last_seen_at} style="short" className="font-mono text-[0.8125rem]" />
              </span>
              {!r.current && (
                <form method="post" action="/api/account/end-session">
                  <input type="hidden" name="csrf" value={csrf} />
                  <input type="hidden" name="id" value={r.id} />
                  <button type="submit" className={command}>
                    Sign out there
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-wrap gap-3">
          <form method="post" action="/api/account/sign-out">
            <input type="hidden" name="csrf" value={csrf} />
            <button type="submit" className={command}>
              Sign out
            </button>
          </form>
          <form method="post" action="/api/account/export">
            <input type="hidden" name="csrf" value={csrf} />
            <button type="submit" className={command}>
              Download my data
            </button>
          </form>
        </div>

        <details className="group mt-8">
          <summary className="cursor-pointer text-[0.9375rem] leading-[1.375rem] text-ink-2 hover:text-ink">Delete my account</summary>
          <div className="mt-3 flex flex-col gap-3 text-[0.9375rem] leading-[1.375rem] text-ink-2">
            <p>
              This removes your address, your services and every session at once. It cannot be undone.
              It needs a sign-in in the last 10 minutes.
            </p>
            <form method="post" action="/api/account/delete">
              <input type="hidden" name="csrf" value={csrf} />
              <button type="submit" className={`${command} text-red-ink`}>
                Delete my account for good
              </button>
            </form>
          </div>
        </details>
      </section>
    </div>
  );
}
