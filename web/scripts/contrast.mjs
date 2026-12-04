// Measures WCAG 2 contrast ratios of the colour tokens in app/globals.css, light and dark.
//   node scripts/contrast.mjs
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

// Every block for the selector (globals.css declares :root and .dark more than once).
function tokens(selector) {
  const blocks = [...css.matchAll(new RegExp(`(?:^|\\n)${selector} \\{([^}]*)\\}`, "g"))];
  return Object.fromEntries(
    blocks.flatMap((b) =>
      [...b[1].matchAll(/--((?:c|tile)-[\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]),
    ),
  );
}

const hex = (rgb) => "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** CSS color-mix(in srgb, a p%, b). */
const mix = (a, p, b) => hex(rgb(a).map((v, i) => (v * p + rgb(b)[i] * (100 - p)) / 100));

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, what it is, minimum]
const PAIRS = [
  ["c-ink", "c-bg", "Headlines, organisation, body", 4.5],
  ["c-ink-2", "c-bg", "Summaries, excerpts", 4.5],
  ["c-ink-3", "c-bg", "Metadata, timestamps, tabs", 4.5],
  ["c-ink-3", "c-surface", "Metadata on surfaces", 4.5],
  ["c-accent", "c-bg", "LIVE kicker, attacker-claim label", 4.5],
  ["c-accent", "c-accent-soft", "Sample data banner label", 4.5],
  ["c-ink", "c-accent-soft", "Sample data banner text", 4.5],
  ["c-bg", "c-ink", "New-events bar text", 4.5],
  ["c-rule-strong", "c-bg", "Section and day rules (non-text)", 3],
  ["c-ink", "c-surface", "Widget titles and values", 4.5],
  ["c-ink-2", "c-surface", "Chart labels, widget text", 4.5],
  ["c-heat-3", "c-bg", "Spike columns, globe dots (non-text)", 3],
  ["chart-grey", "c-surface", "Other chart columns (non-text)", 3],
  ["chip-text", "chip-worst", "Image credit on the lightest picture", 4.5],
  // The Feed (#16).
  ["c-ink-2", "c-bg", "Post action row (outlets, Details, Share, Watch)", 4.5],
  ["c-ink", "c-raised", "Tab bar icons on the bar (its own raised fill)", 4.5],
  ["c-ink", "c-shell", "Tab bar: chosen item's name on its tile", 4.5],
  ["c-ink", "c-surface", "Watch pill, nav highlight, advice box", 4.5],
  ["c-ink-3", "c-surface", "Advice label, details terms", 4.5],
  ["c-bg", "c-ink", "Link copied pill", 4.5],
  // Desk and sheet (option C, 2026-12-02): the menu and header on the desk, lifted controls.
  ["c-ink", "c-shell", "Menu: current place, header, logo", 4.5],
  ["c-ink-2", "c-shell", "Menu rows", 4.5],
  ["c-ink-3", "c-shell", "Menu group label (Themes)", 4.5],
  // red words never sit on the desk: in the dark it is #3D0000, where #FF0000 is only 4.38:1
  ["c-ink", "c-raised", "Fields, search pill, popovers, menu's current place", 4.5],
  ["c-ink-3", "c-raised", "Placeholders and hints in fields", 4.5],
  ["c-ink", "c-pic", "Logo or name on a picture's ground", 3],
  ["c-ink-2", "c-pic", "Caption on a picture's ground", 4.5],
  ["c-heat-2", "c-bg", "Calendar: two incidents (non-text)", 3],
  ["c-heat-4", "c-heat-1", "Calendar: ramp ends apart (non-text)", 3],
  // The owner's scheme (2026-12-03): black, #3D0000, #950101 and red. Verdicts by shape as well
  // as these reds: Act now a filled mark (white icon on the verdict red), Worth checking and No
  // action needed outlined marks and chips (their colour on the raised ground).
  ["c-verdict-act", "c-bg", "Verdict rule and filled mark: Act now (non-text)", 3],
  ["c-verdict-check", "c-bg", "Verdict rule and outline: Worth checking (non-text)", 3],
  ["c-verdict-clear", "c-bg", "Verdict rule and outline: No action needed (non-text)", 3],
  ["white", "c-verdict-act", "Act now mark's icon (non-text)", 3],
  ["white", "c-action", "Primary buttons, Act now chip: white words on #950101", 4.5],
  ["c-verdict-check", "c-raised", "Worth checking chip's words (outlined)", 4.5],
  ["c-verdict-clear", "c-raised", "No action needed chip's words (outlined)", 4.5],
  // #950101 is text only on the light page (9.20:1); on black it is 2.28:1, so red words in the
  // dark theme are --c-accent, #FF0000 (5.25:1), and #950101 there only fills a button
  ["c-red", "c-bg", "Brand red #FF0000: marks and large shapes only (non-text)", 3],
  ["c-ink", "c-shell", "Ink on the desk (#3D0000 in the dark)", 4.5],
  ["c-red", "c-shell", "Brand red on the desk (non-text)", 3],
  ["c-evidence", "c-bg", "Evidence: the gauge's lit end, timeline dots (non-text)", 3],
  ["c-done", "c-bg", "Done: the tracker's fill and ticks (non-text)", 3],
  ...[1, 2, 3, 4, 5].flatMap((n) => [
    ["c-ink", `tile-${n}`, `Tile ${n}: logo or lettermark`, 3],
    ["c-ink-2", `tile-${n}`, `Tile ${n}: organisation caption`, 4.5],
  ]),
];

const light = tokens(":root");
const dark = { ...light, ...tokens("\\.dark") };
// Derived colours, computed the way the CSS computes them.
// Chart columns (.xchart-bar): de-emphasis grey on the widget surface, a separate step per
// theme (globals.css --chart-grey).
light["chart-grey"] = mix(light["c-ink"], 48, light["c-surface"]);
dark["chart-grey"] = mix(dark["c-ink"], 38, dark["c-surface"]);
for (const t of [light, dark]) {
  // Image credit chip: black at 75% over the lightest possible picture (white).
  t["chip-worst"] = mix("#000000", 75, "#ffffff");
  t["chip-text"] = "#ffffff";
  t["white"] = "#ffffff";
}
let failed = 0;
console.log("| Pair | Use | Light | Dark | Needs |");
console.log("|---|---|---|---|---|");
for (const [fg, bg, use, min] of PAIRS) {
  const l = ratio(light[fg], light[bg]);
  const d = ratio(dark[fg], dark[bg]);
  if (l < min || d < min) failed++;
  const mark = (v) => `${v.toFixed(2)}:1${v < min ? " FAIL" : ""}`;
  console.log(`| \`${fg}\` on \`${bg}\` | ${use} | ${mark(l)} | ${mark(d)} | ${min}:1 |`);
}
process.exit(failed ? 1 : 0);
