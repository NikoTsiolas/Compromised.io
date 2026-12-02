// PLUMBING (#24): a bare, unstyled sign-in form that proves the flow end to end. The design
// session (#23) replaces this page; the form posts to /api/account/sign-in, which it may keep.
// The words the real page must carry are in docs/wiki/accounts-and-privacy.md.
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Sign in · Compromised",
  robots: { index: false },
};

const MESSAGES: Record<string, string> = {
  sent: "Check your email. If the address can receive mail, a sign-in link is on its way. It works once, for 15 minutes.",
  email: "Enter an email address, like name@example.com.",
  busy: "Too many sign-in requests from here. Please wait a while and try again.",
  off: "Signing in is not available right now. Everything else on the site still works.",
  link: "That sign-in link has expired or was already used. Ask for a new one below.",
  deleted: "Your account and everything in it has been deleted.",
};

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <main style={{ padding: 16, maxWidth: 560 }}>
      <p>
        <strong>Plumbing page</strong> for the account flow, to be replaced by the designed
        screen.
      </p>
      <h1>Sign in</h1>
      <Suspense fallback={null}>
        <Message searchParams={searchParams} />
      </Suspense>
      <form method="post" action="/api/account/sign-in">
        <label htmlFor="email">Email address</label>{" "}
        <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />{" "}
        <button type="submit">Email me a sign-in link</button>
      </form>
      <p>
        We use your address only to send sign-in links. No password. An account only remembers
        the services you choose, so we can show incidents that involve them.
      </p>
    </main>
  );
}

async function Message({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const params = await searchParams;
  const key = params.sent ? "sent" : params.deleted ? "deleted" : String(params.error ?? "");
  const text = MESSAGES[key];
  return text ? <p role="status">{text}</p> : null;
}
