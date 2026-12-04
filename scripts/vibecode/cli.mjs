#!/usr/bin/env node
// The vibe-coded guard's command line. Rules: rules.mjs. Plain words: docs/vibecode-guard.md.
//
//   node scripts/vibecode/cli.mjs                    check all of web/ against the baseline (CI)
//   node scripts/vibecode/cli.mjs --file <path>...   check only these files (the Claude Code hook)
//   node scripts/vibecode/cli.mjs --all              list every finding, baseline included
//   node scripts/vibecode/cli.mjs --write-baseline   record today's findings as the baseline
//
// Exit 0: nothing new. Exit 2: new signs found (listed on stderr). Anything else (node exits 1 on
// a crash): the check broke.
import { readFileSync, writeFileSync, readdirSync, existsSync, realpathSync } from "node:fs";
import { join, relative, resolve, sep, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { scan, inScope, RULES } from "./scan.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(process.env.VIBECODE_ROOT || join(HERE, "..", ".."));
const BASELINE = join(HERE, "baseline.json");

const args = process.argv.slice(2);
const files = [];
let mode = "check";
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--file") files.push(args[++i]);
  else if (args[i] === "--all") mode = "all";
  else if (args[i] === "--write-baseline") mode = "write";
  else { process.stderr.write(`vibecode: unknown argument ${args[i]}\n`); process.exit(3); }
}

function realRoot() { try { return realpathSync(ROOT); } catch { return ROOT; } }
function toRel(p) {
  let abs = resolve(ROOT, p);
  try { abs = realpathSync(abs); } catch { /* deleted or not yet written */ }
  return relative(realRoot(), abs).split(sep).join("/");
}

function walk(dir, out) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (e.isFile()) {
      const rel = relative(ROOT, full).split(sep).join("/");
      if (inScope(rel)) out.push(rel);
    }
  }
  return out;
}

function loadBaseline() {
  if (!existsSync(BASELINE)) return {};
  return JSON.parse(readFileSync(BASELINE, "utf8")).files || {};
}

// baseline: { file: { "rule  match": count } }
function tally(findings) {
  const t = {};
  for (const f of findings) {
    const k = `${f.rule}  ${f.match}`;
    (t[f.file] ||= {})[k] = ((t[f.file] || {})[k] || 0) + 1;
  }
  return t;
}

function newOnes(findings, base) {
  const byKey = {};
  for (const f of findings) (byKey[`${f.file}\n${f.rule}  ${f.match}`] ||= []).push(f);
  const out = [];
  for (const [k, list] of Object.entries(byKey)) {
    const [file, key] = k.split("\n");
    const allowed = (base[file] || {})[key] || 0;
    if (list.length > allowed) out.push(...(allowed ? list.map((f) => ({ ...f, note: `${allowed} already in the baseline, now ${list.length}` })) : list));
  }
  return out.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

function describe(f) {
  const r = RULES[f.rule];
  return `${f.file}:${f.line}  [${f.rule}] "${f.match}"\n    Why: ${r.why}.\n    Do instead: ${r.fix}.${f.note ? `\n    (${f.note})` : ""}`;
}

const targets = files.length ? files.map(toRel).filter((r) => inScope(r) && existsSync(join(ROOT, r))) : walk(join(ROOT, "web"), []);
const findings = targets.sort().flatMap((rel) => scan(rel, readFileSync(join(ROOT, rel), "utf8")));

if (mode === "write") {
  const t = tally(findings);
  const sorted = Object.fromEntries(Object.keys(t).sort().map((f) => [f, Object.fromEntries(Object.entries(t[f]).sort())]));
  writeFileSync(BASELINE, JSON.stringify({
    about: "Vibe-coded signs already in web/ when the guard arrived. The check fails only on signs not listed here. Shrink it as web/ is fixed: node scripts/vibecode/cli.mjs --write-baseline",
    files: sorted,
  }, null, 2) + "\n");
  console.log(`vibecode: baseline written, ${findings.length} findings in ${Object.keys(t).length} files`);
  process.exit(0);
}

if (mode === "all") {
  for (const f of findings) console.log(describe(f));
  console.log(`\n${findings.length} findings`);
  process.exit(0);
}

const base = loadBaseline();
const fresh = newOnes(findings, base);
if (!files.length) {
  // Report baseline entries that are gone, so the baseline can shrink.
  const now = tally(findings);
  let gone = 0;
  for (const [file, keys] of Object.entries(base)) for (const [k, c] of Object.entries(keys)) gone += Math.max(0, c - ((now[file] || {})[k] || 0));
  if (gone) console.log(`vibecode: ${gone} baseline finding(s) are fixed; shrink the baseline with node scripts/vibecode/cli.mjs --write-baseline`);
}
if (fresh.length) {
  const shown = fresh.slice(0, 12);
  process.stderr.write(`Vibe-coded sign${fresh.length > 1 ? "s" : ""} found (rules: docs/vibecode-guard.md):\n${shown.map(describe).join("\n")}\n`);
  if (fresh.length > shown.length) process.stderr.write(`...and ${fresh.length - shown.length} more.\n`);
  process.exit(2);
}
if (!files.length) console.log(`vibecode: ${targets.length} files checked, no new vibe-coded signs (${findings.length} in the baseline)`);
process.exit(0);
