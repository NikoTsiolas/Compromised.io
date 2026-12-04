// Home's frame for Figma concept A (picked by the owner 2026-12-03): the plain top bar
// (top-bar.tsx), the page on the off-white ground, and the site's footer. No side menu and no
// bottom bar: the top bar's menu icon opens the site's menu on every width, as drawn.
//
// Faces: Hanken Grotesk and Inter, loaded once for the whole site in app/layout.tsx.
import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";

import { TopBar } from "@/components/experience/top-bar";
import { Profile } from "@/components/shell/profile";
import { SiteFooter } from "@/components/site/site-footer";
import { SESSION_COOKIE } from "@/lib/account-cookies";


async function SignedTopBar() {
  const signedIn = Boolean((await cookies()).get(SESSION_COOKIE)?.value);
  return <TopBar current="home" signedIn={signedIn} profile={<Profile current="home" />} />;
}

export function HomeFrame({ status, children }: { status?: ReactNode; children: ReactNode }) {
  return (
    <div className="qz flex min-h-dvh flex-col" data-slot="home-frame">
      <a href="#main" className="sr-only z-50 rounded-[6px] bg-(--qz-ink) px-4 py-2 text-[14px] text-(--qz-bg) focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to the page
      </a>
      <Suspense fallback={<TopBar current="home" signedIn={false} profile={<Profile current="home" />} />}>
        <SignedTopBar />
      </Suspense>
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <SiteFooter status={status} />
    </div>
  );
}
