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
import { getCatalogNames, listEvents } from "@/lib/api";
import { DEFAULT_TAB, toFeedItem } from "@/lib/feed";
import { resolveLogo } from "@/lib/logos";

export const metadata: Metadata = {
  title: "What do you use? · Compromised",
  robots: { index: false },
};

/** How many of the catalog's names lead the page, by how often they are in our log. */
const OFTEN = 24;
/** Names given a drawn mark: the ones shown before "Show all" (the picker's SHOWN). */
const MARKED = 48;

/** Catalog names that are products for IT teams and developers rather than for everyday use;
 * they follow the everyday apps, shops and services (round 1 phone audit: the list opened with
 * GitHub, .NET, NGINX and VMware vSphere under "Tap the shops, banks..."). The catalog has no such
 * flag, so the list is kept here. */
const FOR_IT_TEAMS = new Set(
  (
    "windows-server sharepoint microsoft-exchange azure entra-id dotnet visual-studio-code visual-studio hyper-v github " +
    "webkit google-cloud google-workspace aws hugging-face wordpress stripe qualcomm mediatek arm mikrotik ubiquiti " +
    "draytek zyxel totolink tenda synology qnap hikvision dahua change-healthcare cisco cisco-ios-xe cisco-asa webex " +
    "fortinet fortios fortiweb forticlient fortimanager palo-alto-networks pan-os ivanti ivanti-epmm citrix netscaler " +
    "vmware vsphere esxi broadcom juniper hpe aruba sonicwall check-point f5 sophos watchguard barracuda mitel " +
    "mitel-micollab avaya oracle weblogic sap ibm red-hat linux ubuntu debian apache tomcat struts log4j nginx openssl " +
    "openssh gitlab bitbucket atlassian jira confluence jenkins docker kubernetes npm pypi nuget drupal joomla magento " +
    "salesforce servicenow workday zendesk hubspot mailchimp twilio okta cloudflare akamai crowdstrike sentinelone " +
    "snowflake mongodb elastic splunk solarwinds moveit connectwise kaseya veeam commvault zimbra roundcube crushftp " +
    "cleo manageengine zoho siemens schneider-electric rockwell box"
  ).split(" "),
);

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
  const [catalog, recent, me, services] = await Promise.all([
    getCatalogNames().catch(() => ({ names: [] })),
    listEvents(DEFAULT_TAB, undefined, 100).catch(() => ({ events: [], next_cursor: null })),
    session ? accountApi("/v1/account", { session }).catch(() => null) : null,
    session ? accountApi("/v1/account/services", { session }).catch(() => null) : null,
  ]);
  // The names readers meet most in our log lead; the rest follow A to Z.
  const seen = new Map<string, number>();
  for (const e of recent.events.map(toFeedItem))
    for (const n of new Set([...(e.victims ?? []).map((v) => v.name), ...(e.products ?? []), e.organization ?? ""]))
      if (n) seen.set(n.toLowerCase(), (seen.get(n.toLowerCase()) ?? 0) + 1);
  const forIt = (key: string) => (FOR_IT_TEAMS.has(key) ? 1 : 0);
  const ranked = [...catalog.names].sort(
    (a, b) =>
      forIt(a.key) - forIt(b.key) ||
      (seen.get(b.name.toLowerCase()) ?? 0) - (seen.get(a.name.toLowerCase()) ?? 0) ||
      a.name.localeCompare(b.name),
  );
  const names: PickerName[] = ranked.map((n, i) => ({
    key: n.key,
    name: n.name,
    aliases: n.aliases,
    // a drawn mark only for the names shown first, to keep the page light
    logo: i < MARKED ? resolveLogo(n.logo_key, null, n.name) : null,
    often: i < OFTEN && (seen.get(n.name.toLowerCase()) ?? 0) > 0,
  }));
  const signedIn =
    me?.status === 200 && services?.status === 200
      ? { csrf: (me.body as Account).csrf_token, services: (services.body as { services: Service[] }).services }
      : null;
  return <Picker names={names} signedIn={signedIn} />;
}
