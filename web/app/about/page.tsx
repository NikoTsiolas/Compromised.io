// About (#23): what Compromised is for, in the owner's terms, and where its figures come from.
//
// Since the baseline audit of 2026-12-02 (#16: five grey paragraphs with the right half of the
// screen empty, and nothing on email or workplaces, which version 1 has): how it works as four
// steps, each with its icon; what it sends and to whom; and what an account keeps as a short
// list. The words are the earlier page's and docs/api-email-and-teams.md's; nothing new is
// claimed.
import {
  BellRing,
  Building2,
  ListChecks,
  Mail,
  Newspaper,
  ScanSearch,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import { command } from "@/components/log/controls";
import { AppShell } from "@/components/shell/app-shell";

export const metadata = { title: "About · Compromised" };

const STEPS: { Icon: LucideIcon; title: string; text: string }[] = [
  {
    Icon: Newspaper,
    title: "It reads the reports",
    text: "News outlets, official advisories and security researchers. It writes no articles of its own and links to every report.",
  },
  {
    Icon: ScanSearch,
    title: "It joins them into one incident",
    text: "Reports about the same incident are grouped, so a story told by five outlets is one incident, not five.",
  },
  {
    Icon: ShieldCheck,
    title: "It says how sure that is",
    text: "Always in words: confirmed by the company, reported by news outlets, claimed by attackers, or disputed.",
  },
  {
    Icon: ListChecks,
    title: "It says what to do",
    text: "A verdict for the company's customers in general and the steps to take. Advice from a source is quoted as the source's; general steps are labelled as such.",
  },
];

const H2 = "text-[1.375rem] leading-7 font-bold tracking-[-0.015em] text-ink";

export default function About() {
  return (
    <AppShell current="about">
      <div className="flex flex-col">
        <h1 className="text-[1.875rem] leading-[2.25rem] font-semibold tracking-[-0.025em] text-ink sm:text-[2.375rem] sm:leading-[2.75rem]">
          About Compromised
        </h1>
        <p className="mt-3 max-w-[60ch] text-[1.0625rem] leading-[1.6875rem] text-ink-2">
          Compromised tells you whether something you use was hit by a security incident, how sure anyone is about it,
          and what to do.
        </p>

        <section aria-labelledby="how-it-works" className="mt-12">
          <h2 id="how-it-works" className={H2}>
            How it works
          </h2>
          <ol className="mt-5 grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
            {STEPS.map(({ Icon, title, text }) => (
              <li key={title} className="flex flex-col gap-3 border-t border-rule pt-5">
                <Icon aria-hidden className="size-7 text-ink" strokeWidth={1.5} />
                <h3 className="text-[1.0625rem] leading-6 font-semibold text-ink">{title}</h3>
                <p className="text-[0.9375rem] leading-[1.4375rem] text-ink-2">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <div className="mt-14 grid grid-cols-1 gap-x-16 gap-y-14 lg:grid-cols-2">
          <section aria-labelledby="what-it-sends">
            <h2 id="what-it-sends" className={H2}>
              What it sends, and only when you ask
            </h2>
            <ul className="mt-5 flex flex-col border-t border-rule">
              {[
                {
                  Icon: BellRing,
                  title: "Email alerts",
                  text: "Signed in, you can turn on an email at once when one of your services has an incident we call Act now or Worth checking. Both start off.",
                },
                {
                  Icon: Mail,
                  title: "A weekly email",
                  text: "Everything else about your services waits for one email a week, on Mondays, if you turn it on.",
                },
                {
                  Icon: Building2,
                  title: "For a workplace",
                  text: "A team can list the tools it uses, post alerts to a Slack or Microsoft Teams channel, and send colleagues the weekly email. Nobody is tracked: there is no record of which member did what.",
                },
              ].map(({ Icon, title, text }) => (
                <li key={title} className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-4 border-b border-rule py-5">
                  <Icon aria-hidden className="mt-0.5 size-6 text-ink" strokeWidth={1.5} />
                  <div className="flex flex-col gap-1">
                    <h3 className="text-[1rem] leading-6 font-semibold text-ink">{title}</h3>
                    <p className="text-[0.9375rem] leading-[1.4375rem] text-ink-2">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/my-services" className={command}>
                Choose email in My services
              </Link>
              <Link href="/teams" className={command}>
                Set up a workplace
              </Link>
            </div>
          </section>

          {/* What an account keeps (#24): from docs/wiki/accounts-and-privacy.md. Not the privacy
              notice the owner publishes before sign-in is switched on; a plain summary of it. */}
          <section aria-labelledby="accounts" className="scroll-mt-6">
            <h2 id="accounts" className={H2}>
              Accounts: what we keep
            </h2>
            <p className="mt-2 text-[0.9375rem] leading-[1.4375rem] text-ink-2">
              An account exists only to remember the services you choose. Everything on Compromised stays readable without
              one.
            </p>
            <dl className="mt-4 grid grid-cols-1 gap-x-8 border-t border-rule sm:grid-cols-2">
              <div className="border-b border-rule py-4 sm:border-b-0">
                <dt className="text-[0.9375rem] leading-[1.375rem] font-bold text-ink">We keep</dt>
                <dd className="mt-2">
                  <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[0.9375rem] leading-[1.375rem] text-ink-2 marker:text-ink-3">
                    <li>Your email address, to send sign-in links</li>
                    <li>The date you made the account</li>
                    <li>Your services</li>
                    <li>Each browser you are signed in on, until 30 days after you last use it</li>
                  </ul>
                </dd>
              </div>
              <div className="py-4">
                <dt className="text-[0.9375rem] leading-[1.375rem] font-bold text-ink">We never keep</dt>
                <dd className="mt-2">
                  <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[0.9375rem] leading-[1.375rem] text-ink-2 marker:text-ink-3">
                    <li>A password</li>
                    <li>Your name, phone number, address or payment details</li>
                    <li>Your internet address with your account</li>
                  </ul>
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-[0.9375rem] leading-[1.4375rem] text-ink-2">
              Sign-in links and sessions are stored scrambled, so a copy of the database could not sign anyone in. Your
              address appears in no log. You can see where you are signed in, download everything kept about you, and
              delete your account from My services.
            </p>
          </section>
        </div>

        <div className="mt-14 flex flex-wrap gap-2 border-t border-rule pt-8">
          <Link href="/how-we-score" className={command}>
            How we judge how sure a report is
          </Link>
          <Link href="/terminology" className={command}>
            Terminology
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
