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
      </CalmPage>
    </AppShell>
  );
}
