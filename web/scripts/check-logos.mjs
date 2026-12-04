// The logo coverage check (logos coverage, 2026-12-04), run on demand:
//
//   pnpm logos:check                      the offline part: every entry's logo address
//   BASE_URL=http://localhost:3000 pnpm logos:check   also says where to open the browser part
//
// Offline, it reads the catalog (api/src/compromised/data/catalog.json) and fails when an
// everyday service has no logo address, or an address is not a bare hostname. It makes no network
// request.
//
// Whether each address actually draws a full-colour logo can only be seen in an ordinary browser:
// Brandfetch forbids programmatic access to its logo images and answers automated browsers with a
// redirect (`automated_traffic`, seen 2026-12-01), so this script never fetches one. Open
// /logo-check on a development server (or one built with SAMPLE_PREVIEW=1) whose environment has
// NEXT_PUBLIC_BRANDFETCH_CLIENT_ID: it loads every logo the way the site does and counts the ones
// in colour, the single-colour fallbacks and the unresolved, by name, with a "Copy the report"
// button.
import { readFileSync } from "node:fs";
import path from "node:path";

const catalogFile = path.resolve(import.meta.dirname, "../../api/src/compromised/data/catalog.json");
const catalog = JSON.parse(readFileSync(catalogFile, "utf8"));
const HOSTNAME = /^(?!www\.)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

const entries = catalog.organizations;
const problems = [];
for (const e of entries) {
  if (e.domain && !HOSTNAME.test(e.domain)) problems.push(`${e.name}: "${e.domain}" is not a bare hostname`);
  if (e.people_use && e.everyday !== false && !e.domain) problems.push(`${e.name}: an everyday service with no logo address`);
}
for (const [name, domain] of Object.entries(catalog.domains_by_name ?? {})) {
  if (!HOSTNAME.test(domain)) problems.push(`${name}: "${domain}" is not a bare hostname`);
}

const withDomain = entries.filter((e) => e.domain).length;
console.log(`Catalog: ${entries.length} organisations and products, ${withDomain} with a logo address.`);
console.log(`Known only from incidents, with a checked address: ${Object.keys(catalog.domains_by_name ?? {}).length}.`);
const without = entries.filter((e) => !e.domain).map((e) => e.name);
if (without.length) console.log(`No logo address (drawn from Simple Icons or set in type): ${without.join(", ")}.`);

const base = process.env.BASE_URL;
console.log(
  `\nWhether each logo resolves in colour can only be checked in an ordinary browser (Brandfetch blocks automated checks).` +
    `\nOpen ${base ? `${base.replace(/\/$/, "")}/logo-check` : "/logo-check on a development server"} and wait until "Still loading" reads 0.`,
);

if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
