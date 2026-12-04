// The service picker (v1 layouts, #29, mock C): "What do you use?", its own page, reached from the
// one slim prompt on Home and from Your services' Change. A signed-in reader's choices are kept
// on their account; anyone else's in this browser, with no account needed. Rendered per request
// (it reads the session cookie inside Suspense).
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { Picker, type PickerName } from "@/components/services/picker";
import { AppShell } from "@/components/shell/app-shell";
import { accountApi, currentSession, type Account, type Service } from "@/lib/account";
import { getCatalogNames } from "@/lib/api";
import { resolveLogo } from "@/lib/logos";

export const metadata: Metadata = {
  title: "What do you use? · Compromised",
  robots: { index: false },
};

/** Names given a drawn Simple Icons fallback: the ones shown before "Show all" (the picker's
 * SHOWN), to keep the page light. Every name gets its Brandfetch address. */
const MARKED = 48;

export default function ServicesPage() {
  return (
    <AppShell current="my-services">
      <Suspense fallback={<p className="py-12 text-[0.9375rem] text-ink-3">Loading the list…</p>}>
        <Choose />
      </Suspense>
    </AppShell>
  );
}

async function Choose() {
  await connection();
  const session = await currentSession();
  const [catalog, me, services] = await Promise.all([
    getCatalogNames().catch(() => ({ names: [] })),
    session ? accountApi("/v1/account", { session }).catch(() => null) : null,
    session ? accountApi("/v1/account/services", { session }).catch(() => null) : null,
  ]);
  // In the API's own order: the apps, shops and services people use first, then the rest of the
  // catalog, then organisations with an incident that the catalog does not know.
  const names: PickerName[] = catalog.names.map((n, i) => ({
    key: n.key ?? `name:${n.name.toLowerCase()}`,
    // An organisation known only from the incident log ("log:<slug>", from_incidents) is added by
    // its name, never by that key (the incident-substance session, 2026-12-03).
    catalogKey: n.key && !n.from_incidents && !n.key.startsWith("log:") ? n.key : null,
    name: n.name,
    aliases: n.aliases,
    // Every entry gets its logo's address (nothing loads until its tile is drawn); only the
    // first MARKED carry a drawn fallback mark, to keep the page light.
    logo: resolveLogo(n.logo_key, n.domain, n.name, { compact: i >= MARKED }),
  }));
  const signedIn =
    me?.status === 200 && services?.status === 200
      ? { csrf: (me.body as Account).csrf_token, services: (services.body as { services: Service[] }).services }
      : null;
  return <Picker names={names} signedIn={signedIn} />;
}
