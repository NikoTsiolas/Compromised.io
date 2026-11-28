// The lookup page (#12): a reader types the companies and products they use and sees what has
// been publicly reported about each in the last 90 days. The page shell is static; the names,
// the request and the results live in the browser (components/lookup/lookup-view.tsx), so no
// name is ever in a URL or rendered on the server. No account, and nothing asked of the reader.
import type { Metadata } from "next";
import { Suspense } from "react";

import { BottomTabBar } from "@/components/bencho-pro/bottom-tab-bar";
import { IngestionIndicator } from "@/components/ingestion-status";
import { LookupView } from "@/components/lookup/lookup-view";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export const metadata: Metadata = {
  title: "Lookup · Compromised",
  description:
    "Check the companies and products you use against public security reports from the last 90 days.",
};

export default function LookupPage() {
  return (
    <>
      <SiteHeader current="lookup" tabBar />
      {/* Below 1024px the page keeps room for the tab bar, so it never covers a result. */}
      <main className="mx-auto max-w-[1600px] px-4 pt-6 pb-28 sm:px-6 sm:pt-10 lg:px-10 lg:pb-16">
        <h1 className="text-[28px] leading-[34px] font-bold tracking-[-0.02em] text-ink sm:text-[34px] sm:leading-10">
          Check the companies you use
        </h1>
        <p className="mt-2 mb-8 max-w-[60ch] text-[16px] leading-6 text-ink-2">
          Type the companies, apps and products you use. For each one you see what has been
          publicly reported about it in the last 90 days, from the sources we follow.
        </p>
        <LookupView />
      </main>
      <BottomTabBar current="lookup" />
      <SiteFooter status={
        <Suspense fallback={null}>
            <IngestionIndicator />
          </Suspense>
      } />
    </>
  );
}
