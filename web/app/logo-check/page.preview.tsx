// The logo check (logos coverage, 2026-12-04): every name the service picker offers, with the logo
// a reader would see for it, classed as a full-colour Brandfetch icon, a single-colour Simple Icons
// fallback, or nothing (its name in type). A tool for the team, not a page for readers: built only
// in development or with SAMPLE_PREVIEW=1, like /preview, so never in production.
//
// It runs in a person's ordinary browser on purpose. Brandfetch forbids programmatic access to its
// logo images and answers headless browsers with a redirect (`automated_traffic`), so no script
// can honestly check them; this page loads each one exactly as the site does (hotlinked, origin
// referrer), and `pnpm logos:check` prints where to open it.
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { LogoCheck, type CheckedName } from "@/components/logos/logo-check";
import { getCatalogNames } from "@/lib/api";
import { brandfetchConfigured, resolveLogo } from "@/lib/logos";

export const metadata: Metadata = {
  title: "Logo check · Compromised",
  robots: { index: false, follow: false },
};

export default function LogoCheckPage() {
  return (
    <main className="mx-auto max-w-[1200px] px-6 py-10">
      <Suspense fallback={<p className="text-ink-3">Loading the list…</p>}>
        <Names />
      </Suspense>
    </main>
  );
}

async function Names() {
  await connection();
  const catalog = await getCatalogNames().catch(() => ({ names: [] }));
  const names: CheckedName[] = catalog.names.map((n) => {
    const logo = resolveLogo(n.logo_key, n.domain, n.name);
    return {
      name: n.name,
      domain: n.domain ?? null,
      fromIncidents: Boolean(n.from_incidents),
      everyday: Boolean(n.people_use),
      icon: logo?.brand?.mark ?? null,
      fallback: logo?.path ?? null,
    };
  });
  return <LogoCheck names={names} configured={brandfetchConfigured()} />;
}
