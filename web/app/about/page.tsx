// About (#23): what Compromised is for, in the owner's terms, and where its figures come from.
import Link from "next/link";

import { command } from "@/components/log/controls";
import { AppShell } from "@/components/shell/app-shell";
import { CalmPage } from "@/components/shell/calm-page";

export const metadata = { title: "About · Compromised" };

export default function About() {
  return (
    <AppShell current="about">
      <CalmPage
        title="About Compromised"
        action={
          <>
            <Link href="/how-we-score" className={command}>
              How we judge how sure a report is
            </Link>
            <Link href="/terminology" className={command}>
              Terminology
            </Link>
          </>
        }
      >
        <p>
          Compromised tells you whether something you use was hit by a security incident, how sure
          anyone is about it, and what to do.
        </p>
        <p>
          It reads news outlets, official advisories and security researchers, groups the reports
          about the same incident into one, and links to every one of them. It writes no articles of
          its own.
        </p>
        <p>
          How sure we are is always said in words: confirmed by the organisation, reported by news
          outlets, claimed by attackers, or disputed. Advice comes from the sources; where none gives
          any, general guidance will be labelled as such.
        </p>
        {/* What an account keeps (#24): from docs/wiki/accounts-and-privacy.md. Not the privacy
            notice the owner publishes before sign-in is switched on; a plain summary of it. */}
        <h2 id="accounts" className="mt-6 scroll-mt-6 text-[1.0625rem] leading-[1.6875rem] font-bold text-ink">
          Accounts: what we keep
        </h2>
        <p>
          An account exists only to remember the services you choose. We keep your email address (to
          send sign-in links), the date you made the account, your services, and a record of each
          browser you are signed in on, which ends 30 days after you last use it. No password, name,
          phone number, address or payment details, and never your internet address with your
          account.
        </p>
        <p>
          Sign-in links and sessions are stored scrambled, so a copy of the database could not sign
          anyone in. Your address appears in no log. You can see where you are signed in, download
          everything kept about you, and delete your account from My services. Everything on
          Compromised stays readable without one.
        </p>
      </CalmPage>
    </AppShell>
  );
}
