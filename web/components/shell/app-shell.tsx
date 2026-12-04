// Every page's frame since 2026-12-03 (the owner on the new Home: "Yes, other pages"): Home's top
// bar (the menu icon that opens every place, the centred mark, search, the account and "Your
// services"), the way back from an inner page beside the menu icon, the content on the off-white
// ground at Home's measure, and the footer. One pattern on every width: no left menu and no bottom
// bar; the menu icon opens the site's menu sheet on phones and desktops alike.
import { cookies } from "next/headers";
import { Suspense, ViewTransition, type ReactNode } from "react";

import { TopBar } from "@/components/experience/top-bar";
import { BackLink } from "@/components/shell/back-link";
import { CONTENT } from "@/components/shell/content";
import { Profile } from "@/components/shell/profile";
import { SiteFooter } from "@/components/site/site-footer";
import { SESSION_COOKIE } from "@/lib/account-cookies";
import type { Place } from "@/lib/nav";

export { CONTENT };

async function SignedBar({ current, back }: { current?: Place; back: ReactNode }) {
  const signedIn = Boolean((await cookies()).get(SESSION_COOKIE)?.value);
  return <TopBar current={current} back={back} signedIn={signedIn} profile={<Profile current={current} />} />;
}

export function AppShell({
  current,
  status,
  children,
}: {
  current?: Place;
  /** The sources' status for the footer (streamed on real pages). */
  status?: ReactNode;
  children: ReactNode;
}) {
  const back = <BackLink current={current} />;
  return (
    <div className="site flex min-h-dvh flex-col">
      {/* the first stop for a keyboard: past the bar to the page */}
      <a
        href="#main"
        className="sr-only z-50 rounded-[6px] bg-ink px-4 py-2 text-[0.9375rem] font-medium text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to the page
      </a>
      <ViewTransition name="site-header" default="none">
        <Suspense fallback={<TopBar current={current} back={back} signedIn={false} profile={<Profile current={current} />} />}>
          <SignedBar current={current} back={back} />
        </Suspense>
      </ViewTransition>
      <div className="sheet flex flex-1 flex-col">
        <main id="main" tabIndex={-1} className={`${CONTENT} flex-1 pt-6 pb-12 outline-none lg:pt-12`}>
          {children}
        </main>
        <SiteFooter status={status} />
      </div>
    </div>
  );
}
