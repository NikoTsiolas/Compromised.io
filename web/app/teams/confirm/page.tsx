// Confirming a team's weekly email (docs/api-email-and-teams.md, "Joining a team"): the link from
// the one invitation email. Nothing happens until the reader presses Confirm. Signed in with the
// invited address, they also join the team.
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { ConfirmTeam } from "@/components/teams/confirm-team";
import { AppShell } from "@/components/shell/app-shell";
import { signedIn } from "@/lib/teams";

export const metadata: Metadata = { title: "Confirm a team's weekly email · Compromised", robots: { index: false } };

export default function Confirm() {
  return (
    <AppShell>
      <Suspense fallback={null}>
        <Body />
      </Suspense>
    </AppShell>
  );
}

async function Body() {
  await connection();
  const me = await signedIn();
  return <ConfirmTeam csrf={me?.csrf ?? null} />;
}
