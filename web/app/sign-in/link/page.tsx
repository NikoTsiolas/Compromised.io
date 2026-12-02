// PLUMBING (#24): where the emailed link lands. The token is in the address's fragment
// (#token=...), which browsers never send to a server, so it reaches no server or platform log;
// a script reads it into the form. Nothing happens until the reader presses the button, so a
// mail scanner that follows links does not use the link up. Replaced by the design session.
import type { Metadata } from "next";

import { LinkForm } from "./link-form";

export const metadata: Metadata = {
  title: "Sign in · Compromised",
  robots: { index: false },
};

export default function SignInLinkPage() {
  return (
    <main style={{ padding: 16, maxWidth: 560 }}>
      <p>
        <strong>Plumbing page</strong> for the account flow, to be replaced by the designed
        screen.
      </p>
      <h1>Sign in to Compromised</h1>
      <LinkForm />
    </main>
  );
}
