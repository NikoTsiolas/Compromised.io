// Sign in (#24, designed for #23): passwordless, by a link sent to the reader's email. One field,
// what the address is for in one line, one button; once sent, the form gives way to "Check your
// email", which never says whether the address already has an account. After Pi's and VEED's
// email step and Miro's and Netflix's "Check your email" (Mobbin, 2026-12-02), without their
// boxes. The form posts to /api/account/sign-in and works without script. The words the screen
// must carry are in docs/wiki/accounts-and-privacy.md.
//
// Since the baseline audit of 2026-12-02 (#17, #24): the main button is the page's one filled
// button; beside the form, what an account is for, so the page is not a lone field on an empty
// sheet; and "Check your email" names the address (masked, from a 15-minute cookie on this
// browser only, never the URL), says where else to look, and does not repeat its heading.
import {
  BellRing,
  ListChecks,
  MonitorSmartphone,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { command, field, primary } from "@/components/log/controls";
import { AppShell } from "@/components/shell/app-shell";
import { SENT_TO_COOKIE } from "@/lib/account-cookies";

import { MarkInvalid } from "./mark-invalid";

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

const FOR: { Icon: LucideIcon; title: string; text: string }[] = [
  {
    Icon: MonitorSmartphone,
    title: "Your services on every device",
    text: "Home and My services lead with the services you chose, wherever you sign in.",
  },
  {
    Icon: ListChecks,
    title: "The steps you ticked",
    text: "Ticked steps are kept on your account instead of in one browser.",
  },
  {
    Icon: BellRing,
    title: "Email, only if you turn it on",
    text: "An alert when one of your services has an incident we call Act now or Worth checking, or one email a week. Both start off.",
  },
];

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  // The form is part of the prerendered page and is sent once. Only what depends on the request
  // streams in after it, into small slots: "Check your email" (which hides the form, by CSS, so
  // this works without script), the problem line and the deleted notice. The form must never sit
  // in a Suspense fallback: the streamed copy would replace it, and with it whatever the reader
  // had already typed (the flaky sign-in on CI, 2026-12-03).
  return (
    <AppShell current="account">
      <div className="[&:has([data-slot=sent])>[data-slot=sign-in-form]]:hidden">
        <Suspense fallback={null}>
          <Sent searchParams={searchParams} />
        </Suspense>
        <div data-slot="sign-in-form">
          <SignInForm searchParams={searchParams} />
        </div>
      </div>
    </AppShell>
  );
}

function Frame({
  title,
  children,
  aside,
  live = false,
}: {
  title: string;
  children: ReactNode;
  aside?: ReactNode;
  live?: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-x-16 gap-y-12 pt-4 sm:pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* once sent, the heading and its line are announced together */}
      <div
        className="flex max-w-[60ch] flex-col"
        role={live ? "status" : undefined}
      >
        <h1 className="text-[1.875rem] leading-[2.25rem] font-semibold tracking-[-0.025em] text-ink sm:text-[2.375rem] sm:leading-[2.75rem]">
          {title}
        </h1>
        <div className="mt-4 flex flex-col gap-3 text-[1.0625rem] leading-[1.6875rem] text-ink-2">
          {children}
        </div>
      </div>
      {aside}
    </div>
  );
}

/** What an account is for, beside the form. */
function AccountFor() {
  return (
    <section
      aria-labelledby="account-for"
      className="flex min-w-0 flex-col lg:border-l lg:border-rule lg:pl-12"
      data-slot="account-for"
    >
      <h2
        id="account-for"
        className="text-[1.0625rem] leading-6 font-bold text-ink"
      >
        What an account does
      </h2>
      <ul className="mt-3 flex flex-col border-t border-rule">
        {FOR.map(({ Icon, title, text }) => (
          <li
            key={title}
            className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-4 border-b border-rule py-4"
          >
            <Icon
              aria-hidden
              className="mt-0.5 size-6 text-ink"
              strokeWidth={1.5}
            />
            <div className="flex flex-col gap-1">
              <h3 className="text-[1rem] leading-6 font-semibold text-ink">
                {title}
              </h3>
              <p className="text-[0.9375rem] leading-[1.375rem] text-ink-2">
                {text}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[0.9375rem] leading-[1.375rem] text-ink-2">
        Everything on Compromised stays readable without one.{" "}
        <Link
          href="/about#accounts"
          className="text-ink underline decoration-rule underline-offset-4 hover:decoration-ink"
        >
          What we keep
        </Link>
      </p>
    </section>
  );
}

type Search = Pick<PageProps<"/sign-in">, "searchParams">;

async function Sent({ searchParams }: Search) {
  const params = await searchParams;
  if (params.sent) {
    const sentTo = (await cookies()).get(SENT_TO_COOKIE)?.value ?? null;
    return (
      <div data-slot="sent">
        <Frame
          title="Check your email"
          live
          aside={
            <section
              aria-labelledby="no-link"
              className="flex min-w-0 flex-col lg:border-l lg:border-rule lg:pl-12"
              data-slot="no-link"
            >
              <h2
                id="no-link"
                className="text-[1.0625rem] leading-6 font-bold text-ink"
              >
                No email after a few minutes?
              </h2>
              <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-[0.9375rem] leading-[1.375rem] text-ink-2 marker:text-ink-3">
                <li>
                  Look in your spam or junk folder, and in any tab your email
                  sorts updates into.
                </li>
                <li>Check the address for a typing mistake.</li>
                <li>Ask for a new link, to the same address or another.</li>
              </ul>
            </section>
          }
        >
          <p data-slot="sent-to">
            {sentTo ? (
              <>
                If <span className="font-medium text-ink">{sentTo}</span> can
                receive mail, a sign-in link is on its way.
              </>
            ) : (
              "If the address can receive mail, a sign-in link is on its way."
            )}{" "}
            It works once, for 15 minutes.
          </p>
          <p>
            Open it in this browser to sign in straight away. Nothing else to
            remember.
          </p>
          <Link href="/sign-in" className={`${command} mt-3 h-11 self-start`}>
            Send a new link, or use another address
          </Link>
        </Frame>
      </div>
    );
  }
  return null;
}

async function Problem({ searchParams }: Search) {
  const params = await searchParams;
  const problem =
    typeof params.error === "string" ? (PROBLEMS[params.error] ?? null) : null;
  if (!problem) return null;
  return (
    <>
      <p
        id="email-problem"
        role="alert"
        className="text-[0.9375rem] leading-[1.375rem] text-red-ink"
      >
        {problem}
      </p>
      {problem === PROBLEMS.email && <MarkInvalid id="email" />}
    </>
  );
}

async function Deleted({ searchParams }: Search) {
  const params = await searchParams;
  return params.deleted ? (
    <p role="status">Your account and everything in it has been deleted.</p>
  ) : null;
}

function SignInForm({ searchParams }: Search) {
  return (
    <Frame title="Sign in" aside={<AccountFor />}>
      <Suspense fallback={null}>
        <Deleted searchParams={searchParams} />
      </Suspense>
      <p>
        An account remembers the services you use, so My services and your first
        page show the incidents that involve them.
      </p>
      <form
        method="post"
        action="/api/account/sign-in"
        className="mt-4 flex max-w-[420px] flex-col gap-2"
      >
        <label
          htmlFor="email"
          className="text-[0.9375rem] leading-5 font-bold text-ink"
        >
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
          aria-describedby="email-problem email-use"
          className={field}
        />
        <Suspense fallback={null}>
          <Problem searchParams={searchParams} />
        </Suspense>
        <p
          id="email-use"
          className="text-[0.9375rem] leading-[1.375rem] text-ink-2"
        >
          We use your address only to send sign-in links. No password.
        </p>
        <button type="submit" className={`${primary} mt-3 self-start`}>
          Email me a sign-in link
        </button>
      </form>
    </Frame>
  );
}
