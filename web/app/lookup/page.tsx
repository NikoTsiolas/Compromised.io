// The lookup page (#12): a reader types the companies and products they use and sees what has
// been publicly reported about each in the last 90 days. The page shell is static; the names,
// the request and the results live in the browser (components/lookup/lookup-view.tsx), so no
// name is ever in a URL or rendered on the server. No account, and nothing asked of the reader.
import type { Metadata } from "next";
import { Suspense } from "react";

import { IngestionIndicator } from "@/components/ingestion-status";
import { LookupView } from "@/components/lookup/lookup-view";
import { AppShell } from "@/components/shell/app-shell";

export const metadata: Metadata = {
  title: "Lookup · Compromised",
  description:
    "Check the companies and products you use against public security reports from the last 90 days.",
};

export default function LookupPage() {
  return (
    <AppShell
      current="my-services"
      status={
        <Suspense fallback={null}>
          <IngestionIndicator />
        </Suspense>
      }
    >
      {/* Below 1024px the page keeps room for the tab bar, so it never covers a result. */}
      <div>
        <h1 className="text-[1.75rem] leading-[2.125rem] font-semibold tracking-[-0.02em] text-ink sm:text-[2.125rem] sm:leading-10">
          Check the companies you use
        </h1>
        <p className="mt-2 mb-8 max-w-[60ch] text-[1rem] leading-6 text-ink-2">
          Type the companies, apps and products you use. For each one you see what has been
          publicly reported about it in the last 90 days, from the sources we follow.
        </p>
        <LookupView />
      </div>
    </AppShell>
  );
}
