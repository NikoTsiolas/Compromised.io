// Sign in (#24, designed for #23): passwordless, by a link sent to the reader's email. One field,
// what the address is for in one line, one button; once sent, the form gives way to "Check your
// email", which never says whether the address already has an account. After Pi's and VEED's
// email step and Miro's and Netflix's "Check your email" (Mobbin, 2026-12-02), without their
// boxes. The form posts to /api/account/sign-in and works without script. The words the screen
// must carry are in docs/wiki/accounts-and-privacy.md.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { command, field } from "@/components/log/controls";
import { AppShell } from "@/components/shell/app-shell";
import { CalmPage } from "@/components/shell/calm-page";

export const metadata: Metadata = {
  title: "Sign in · Compromised",
  robots: { index: false },
};

const PROBLEMS: Record<string, string> = {
  email: "Enter an email address, like name@example.com.",
  busy: "Too many sign-in requests from here. Please wait a while and try again.",
  off: "Signing in is not switched on yet. Everything else on Compromised works without an account.",
  link: "That sign-in link has expired or was already used. Ask for a new one below.",
};

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <AppShell current="account">
      <Suspense fallback={<SignInForm problem={null} deleted={false} />}>
        <SignIn searchParams={searchParams} />
      </Suspense>
    </AppShell>
  );
}

async function SignIn({ searchParams }: Pick<PageProps<"/sign-in">, "searchParams">) {
  const params = await searchParams;
  if (params.sent) {
    return (
      <CalmPage
        title="Check your email"
        action={
          <Link href="/sign-in" className={command}>
            Use a different address
          </Link>
        }
      >
        <p role="status">
          Check your email. If the address can receive mail, a sign-in link is on its way. It works
          once, for 15 minutes.
        </p>
        <p>Open it in this browser to sign in straight away. Nothing else to remember.</p>
      </CalmPage>
    );
  }
  const problem = typeof params.error === "string" ? (PROBLEMS[params.error] ?? null) : null;
  return <SignInForm problem={problem} deleted={Boolean(params.deleted)} />;
}

function SignInForm({ problem, deleted }: { problem: string | null; deleted: boolean }) {
  return (
    <CalmPage title="Sign in">
      {deleted && <p role="status">Your account and everything in it has been deleted.</p>}
      <p>
        An account remembers the services you use, so My services and your first page show the
        incidents that involve them. Everything on Compromised stays readable without one.
      </p>
      <form method="post" action="/api/account/sign-in" className="mt-4 flex max-w-[420px] flex-col gap-2">
        <label htmlFor="email" className="text-[0.9375rem] leading-5 font-bold text-ink">
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          maxLength={254}
          aria-describedby={problem ? "email-problem email-use" : "email-use"}
          aria-invalid={problem === PROBLEMS.email || undefined}
          className={field}
        />
        {problem && (
          <p id="email-problem" role="alert" className="text-[0.9375rem] leading-[1.375rem] text-red-ink">
            {problem}
          </p>
        )}
        <p id="email-use" className="text-[0.9375rem] leading-[1.375rem] text-ink-2">
          We use your address only to send sign-in links. No password.{" "}
          <Link href="/about#accounts" className="text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
            What we keep
          </Link>
        </p>
        <button type="submit" className={`${command} mt-3 self-start`}>
          Email me a sign-in link
        </button>
      </form>
    </CalmPage>
  );
}
