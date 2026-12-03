// Any address that leads nowhere, inside the site's shell (components/site/not-here.tsx).
import type { Metadata } from "next";

import { AppShell } from "@/components/shell/app-shell";
import { NotHere } from "@/components/site/not-here";

export const metadata: Metadata = { title: "Not found · Compromised", robots: { index: false } };

export default function NotFound() {
  return (
    <AppShell>
      <NotHere title="This page isn’t here" line="The address may be mistyped, or the page may have moved. Search, or start from a theme." />
    </AppShell>
  );
}
