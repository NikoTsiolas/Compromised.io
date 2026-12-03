// "This wasn't me" (docs/api-email-and-teams.md): from a team invitation the reader did not ask
// for. The token is in the link's fragment, so it reaches no server log; the page reads it and
// posts it only when the reader presses the button.
import type { Metadata } from "next";

import { NeverEmail } from "@/components/teams/never-email";
import { AppShell } from "@/components/shell/app-shell";

export const metadata: Metadata = { title: "Never invite this address · Compromised", robots: { index: false } };

export default function Never() {
  return (
    <AppShell>
      <NeverEmail />
    </AppShell>
  );
}
