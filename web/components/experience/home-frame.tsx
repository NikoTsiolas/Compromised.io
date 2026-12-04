// Home's frame for Figma concept A (picked by the owner 2026-12-03): the plain top bar
// (top-bar.tsx), the page on the off-white ground, and the site's footer. No side menu and no
// bottom bar: the top bar's menu icon opens the site's menu on every width, as drawn.
//
// Faces, as the concept sets them: Hanken Grotesk for headlines and Inter for everything else,
// self-hosted by next/font with metric-matched fallbacks.
import { cookies } from "next/headers";
import { Hanken_Grotesk, Inter } from "next/font/google";
import { Suspense, type ReactNode } from "react";

import { ThemeSwitch } from "@/components/bencho-pro/theme-switch";
import { TopBar } from "@/components/experience/top-bar";
import { Profile } from "@/components/shell/profile";
import { SiteFooter } from "@/components/site/site-footer";
import { SESSION_COOKIE } from "@/lib/account-cookies";

const head = Hanken_Grotesk({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-qz-head", display: "swap" });
const text = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-qz-text", display: "swap" });

async function SignedTopBar() {
  const signedIn = Boolean((await cookies()).get(SESSION_COOKIE)?.value);
  return <TopBar signedIn={signedIn} profile={<Profile current="home" />} />;
}

export function HomeFrame({ status, children }: { status?: ReactNode; children: ReactNode }) {
  return (
    <div className={`${head.variable} ${text.variable} qz flex min-h-dvh flex-col`} data-slot="home-frame">
      <a href="#main" className="sr-only z-50 rounded-[6px] bg-(--qz-ink) px-4 py-2 text-[14px] text-(--qz-bg) focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to the page
      </a>
      <Suspense fallback={<TopBar signedIn={false} profile={<Profile current="home" />} />}>
        <SignedTopBar />
      </Suspense>
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <div className="mx-auto flex w-full max-w-[1220px] justify-end px-4 pt-6 lg:px-0">
        <ThemeSwitch />
      </div>
      <SiteFooter status={status} />
    </div>
  );
}
