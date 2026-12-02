// Where the emailed link lands (#24, designed for #23). The token is in the address's fragment
// (#token=...), which browsers never send to a server, so it reaches no server or platform log;
// a script reads it into the form. Nothing happens until the reader presses Sign in, so a mail
// scanner that follows links does not use the link up.
import type { Metadata } from "next";

import { AppShell } from "@/components/shell/app-shell";
import { CalmPage } from "@/components/shell/calm-page";

import { LinkForm } from "./link-form";

export const metadata: Metadata = {
  title: "Sign in · Compromised",
  robots: { index: false },
};

export default function SignInLinkPage() {
  return (
    <AppShell current="account">
      <CalmPage title="Sign in to Compromised">
        <LinkForm />
      </CalmPage>
    </AppShell>
  );
}
