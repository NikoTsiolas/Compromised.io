// The profile entry (#23): where signing in will be. Accounts without passwords (an emailed link
// first) are being built on another branch (#24); until then the page says so, and that the site
// stays readable without an account.
import Link from "next/link";

import { command } from "@/components/log/controls";
import { AppShell } from "@/components/shell/app-shell";
import { CalmPage } from "@/components/shell/calm-page";

export const metadata = { title: "Sign in · Compromised" };

export default function Account() {
  return (
    <AppShell current="account">
      <CalmPage
        title="Sign in"
        action={
          <Link href="/" className={command}>
            Back to the latest incidents
          </Link>
        }
      >
        <p>Accounts are coming soon: no password, just a link sent to your email.</p>
        <p>
          With one you will choose the services you use and see the incidents that touch them first.
          Everything on Compromised stays readable without an account.
        </p>
      </CalmPage>
    </AppShell>
  );
}
