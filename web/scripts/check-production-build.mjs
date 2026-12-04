// CI check after `next build` without SAMPLE_PREVIEW (#14): the sample-data /preview route and
// its sample values are absent from the production build. Exits non-zero if any trace remains.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const next = path.resolve(import.meta.dirname, "..", ".next");
const problems = [];

const routes = JSON.parse(readFileSync(path.join(next, "app-path-routes-manifest.json"), "utf8"));
for (const route of Object.values(routes)) {
  if (route === "/preview" || route.startsWith("/preview/")) problems.push(`route ${route}`);
  // the team's logo check (logos coverage, 2026-12-04) is a development tool, like /preview
  if (route === "/logo-check") problems.push(`route ${route}`);
}

// The banner every sample page carries; it must appear in no server or browser file.
const MARKER = "Sample data notice";
function scan(dir) {
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) scan(file);
    else if (/\.(js|html|rsc|json|body|meta)$/.test(name) && readFileSync(file, "utf8").includes(MARKER)) {
      problems.push(`sample content in ${path.relative(next, file)}`);
    }
  }
}
scan(path.join(next, "server"));
scan(path.join(next, "static"));

if (problems.length) {
  console.error(`The production build contains the sample preview:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log("Production build: no /preview route and no sample data.");
