// node --test scripts/vibecode/   (pnpm test:vibecode)
import { test } from "node:test";
import assert from "node:assert/strict";
import { scan, inScope, judgeRgb } from "./scan.mjs";
import { RULES } from "./rules.mjs";

const rules = (file, text) => scan(file, text).map((f) => f.rule);
const tsx = (body) => rules("web/components/x.tsx", body);
const css = (body) => rules("web/app/x.css", body);
const has = (got, rule) => assert.ok(got.includes(rule), `expected ${rule}, got [${got}]`);
const none = (got) => assert.deepEqual(got, []);

test("every rule has a reason and a fix", () => {
  for (const [id, r] of Object.entries(RULES)) assert.ok(r.why && r.fix, id);
});

test("scope: web UI source only", () => {
  assert.ok(inScope("web/components/a.tsx"));
  assert.ok(inScope("web/app/globals.css"));
  assert.ok(inScope("web/public/brand/mark.svg"));
  for (const p of ["api/x.py", "web/README.md", "web/e2e/home.spec.ts", "web/scripts/contrast.mjs",
    "web/node_modules/a/b.js", "web/next.config.ts", "web/next-env.d.ts", "web/lib/a.test.ts", "docs/x.tsx"])
    assert.ok(!inScope(p), p);
});

test("colour: the scheme, white, black and plain greys pass", () => {
  none(css(".a { color: #000; background: #3D0000; border-color: #950101; fill: #ff0000; }"));
  none(css(".a { color: #fff; background: #ffffff; outline-color: #777777; }"));
  none(css(".a { color: rgb(20 20 20); background: rgba(0,0,0,.4); border-color: hsl(0 0% 50%); }"));
  none(css(".a { color: oklch(0.5 0 0); }"));
  none(tsx('<div className="bg-black/10 text-white bg-neutral-100 border-neutral-800" />'));
  assert.equal(judgeRgb(0x95, 0x01, 0x01), null);
});

test("colour: other hues are flagged, in every notation", () => {
  has(css(".a { color: #6d3fc4; }"), "off-scheme-colour");
  has(css(".a { color: rgb(52, 86, 163); }"), "off-scheme-colour");
  has(css(".a { color: hsl(210 80% 40%); }"), "off-scheme-colour");
  has(css(".a { color: oklch(0.6 0.2 260); }"), "off-scheme-colour");
  has(css(".a { color: purple; }"), "off-scheme-colour");
  has(tsx('<path fill="blue" />'), "off-scheme-colour");
  has(tsx('<div className="bg-[#3456a3]" />'), "off-scheme-colour");
  for (const p of ["purple", "violet", "indigo", "fuchsia", "pink", "orange", "amber", "yellow", "teal", "cyan", "sky", "blue", "emerald", "green", "lime", "red", "rose"])
    has(tsx(`<div className="text-${p}-600" />`), "off-scheme-colour");
  has(tsx('<div className="hover:border-emerald-500" />'), "off-scheme-colour");
});

test("colour: tinted greys are flagged, neutral is not", () => {
  for (const g of ["slate", "gray", "zinc", "stone"]) has(tsx(`<p className="text-${g}-500" />`), "tinted-grey");
  has(css(":root { --c-bg: #f8f9fb; }"), "tinted-grey");
  none(tsx('<p className="text-neutral-500" />'));
});

test("colour: not confused by links, ids, entities or comments", () => {
  none(tsx('<a href="#feed">Skip to the feed</a>'));
  none(tsx('<a href="/events/12#bead">x</a> <p>&#123;</p>'));
  none(tsx("// see #3456a3 in the old palette (#100)\nconst a = 1;"));
  none(css("/* was #6d3fc4 */ .a { color: #000; }"));
  none(tsx('<div className="from-[10%]" id="decade" />'));
});

test("pale tints", () => {
  has(tsx('<div className="bg-red-50 p-4" />'), "pale-tint");
  has(tsx('<div className="bg-amber-100" />'), "pale-tint");
  has(tsx('<div className="bg-red-500/10" />'), "pale-tint");
  has(tsx('<div className="bg-destructive/10" />'), "pale-tint");
  has(tsx('<div className="bg-red-soft" />'), "pale-tint");
  has(css(".a { background: var(--c-accent-soft); }"), "pale-tint");
  has(css(".a { background: rgba(200, 31, 31, 0.08); }"), "pale-tint");
  has(css(".a { background: #ff000014; }"), "pale-tint");
  has(css(".a { background: #fef5f4; }"), "pale-tint");
  has(css(".a { background: color-mix(in srgb, var(--c-accent) 10%, transparent); }"), "pale-tint");
  none(tsx('<div className="bg-destructive/80 bg-black/5" />'));
  none(css(".a { background: color-mix(in srgb, var(--c-ink) 6%, var(--c-bg)); }"));
});

test("gradients and gradient text", () => {
  has(tsx('<div className="bg-gradient-to-r from-purple-500 to-pink-500" />'), "gradient");
  has(tsx('<div className="bg-linear-to-b from-black via-ink" />'), "gradient");
  has(tsx('<div className="bg-radial" />'), "gradient");
  has(css(".a { background: linear-gradient(90deg, #000, #950101); }"), "gradient");
  has(css(".a { background-image: radial-gradient(circle, #000 0%, transparent 70%); }"), "gradient");
  has(tsx('<div style={{ background: "conic-gradient(red, black)" }} />'), "gradient");
  has(tsx("<svg><linearGradient id='g' /></svg>"), "gradient");
  has(tsx('<h1 className="bg-clip-text text-transparent" />'), "gradient-text");
  has(css("h1 { -webkit-background-clip: text; }"), "gradient-text");
  // an underline drawn with a one-colour "gradient", and a transparency mask, are not colour
  none(css(".u { background: linear-gradient(currentColor, currentColor) 0 62% / 0% 1.5px no-repeat; }"));
  none(tsx('<span className="[mask-image:linear-gradient(transparent,#000_20%,#000_80%,transparent)]" />'));
  none(tsx('<a className="scroll-to-top" />'));
});

test("glow, glass and blur", () => {
  has(css(".dot { box-shadow: 0 0 12px #ff0000; }"), "glow");
  has(css(".dot { box-shadow: 0 0 0 1px #000, 0 0 24px rgba(255,0,0,.6); }"), "glow");
  has(tsx('<span className="shadow-[0_0_20px_rgba(255,0,0,0.5)]" />'), "glow");
  has(tsx('<div style={{ boxShadow: "0 0 30px #950101" }} />'), "glow");
  has(css(".a { filter: drop-shadow(0 0 8px #ff0000); }"), "glow");
  has(css(".a { text-shadow: 0 0 10px #fff; }"), "glow");
  none(css(".a { box-shadow: inset 0 0 0 1px #000; }"));
  none(css(".a { box-shadow: 0 1px 2px rgba(0,0,0,.08); }"));
  has(tsx('<div className="backdrop-blur-md bg-white/60" />'), "glass");
  has(css(".a { backdrop-filter: blur(12px); }"), "glass");
  has(tsx('<div className="absolute blur-3xl bg-red-ink" />'), "blur-haze");
  has(css(".haze { filter: blur(40px); }"), "blur-haze");
  none(css("@keyframes in { from { opacity: 0; filter: blur(4px); } }"));
  none(tsx("const blur = 4; const x = { blur };"));
});

test("looping motion, with the globe allowed by name", () => {
  for (const c of ["animate-pulse", "animate-ping", "animate-bounce", "animate-spin"]) has(tsx(`<i className="${c}" />`), "looping-motion");
  has(css(".a { animation: shimmer 2s linear infinite; }"), "looping-motion");
  has(css(".a { animation-iteration-count: infinite; }"), "looping-motion");
  has(tsx("<motion.div animate={{ x: 4 }} transition={{ repeat: Infinity }} />; useReducedMotion();"), "looping-motion");
  has(tsx('<div style={{ animation: "spin 1s linear infinite" }} />'), "looping-motion");
  none(tsx('<i className="animate-in fade-in" />'));
  none(rules("web/components/bencho-pro/incident-globe/incident-globe.tsx", '<i className="animate-spin" />'));
  has(rules("web/components/bencho-pro/incident-globe/other.tsx", '<i className="animate-spin" />'), "looping-motion");
});

test("framer-motion needs a reduced-motion check", () => {
  has(tsx('import { motion } from "framer-motion";\n<motion.div />'), "motion-no-reduced");
  none(tsx('import { motion, useReducedMotion } from "framer-motion";\nconst still = useReducedMotion();'));
});

test("colour fills on cards, tiles and blocks", () => {
  has(tsx('<div className="bg-red-ink p-6 text-white" />'), "colour-fill");
  has(tsx('<div className="aspect-video bg-[var(--c-verdict-act)]" />'), "colour-fill");
  has(tsx('<section className="rounded-2xl bg-[#950101] px-6 py-8" />'), "colour-fill");
  has(css(".tile-ground[data-level='act_now'] { background: var(--c-tile-act); }"), "colour-fill");
  has(css(".card { background-color: #950101; }"), "colour-fill");
  // a small solid mark, or a button, is fine
  none(tsx('<span className="size-2 bg-red-ink" />'));
  none(tsx('<button className="h-9 px-4 py-2 bg-destructive text-white" />'));
  none(css(".verdict-mark { background: var(--verdict); }"));
});

test("side stripes", () => {
  has(tsx('<div className="border-l-4 border-red-500 p-4" />'), "side-stripe");
  has(tsx('<div className="border-l-[3px] border-l-red-ink" />'), "side-stripe");
  has(css(".card { border-left: 4px solid var(--c-accent); }"), "side-stripe");
  none(tsx('<div className="border-l border-rule" />'));
  none(tsx('<div className="border-l-2 border-black" />'));
});

test("emoji and symbols in text", () => {
  has(tsx("<p>Stay safe 🔒</p>"), "emoji-icon");
  has(tsx("<span>✨ New</span>"), "emoji-icon");
  has(tsx('const label = "✓ Done";'), "emoji-icon");
  has(tsx("<li>⚠ Check this</li>"), "emoji-icon");
  has(css('.ok::before { content: "✓"; }'), "emoji-icon");
  none(tsx("<p>© 2026 Compromised™ — 3 × 4 → next</p>"));
});

test("stock phrases, vague labels and verdicts on the reader", () => {
  has(tsx("<h1>Unlock your security</h1>"), "stock-phrase");
  has(tsx('<p>{"A seamless way to stay informed"}</p>'), "stock-phrase");
  has(tsx("<h2>Welcome back!</h2>"), "stock-phrase");
  has(tsx("<p>Effortlessly track every breach.</p>"), "stock-phrase");
  none(tsx('<p>A demand for money to unlock them.</p>; const k = "seamless";'));
  none(tsx("function unlockStep() { elevate(); }"));
  has(tsx("<button>Submit</button>"), "vague-label");
  has(tsx("<a href='/x'>Learn more</a>"), "vague-label");
  has(tsx('<Button label="Click here" />'), "vague-label");
  none(tsx('<button type="submit">Save my services</button>'));
  none(tsx("<p>Learn more about how we score in the guide.</p>"));
  has(tsx("<p>Good news: you are safe.</p>"), "reader-verdict");
  has(tsx('const m = "You\'ve been compromised";'), "reader-verdict");
  none(tsx("<p>Customers of this company may be affected.</p>"));
});

test("stock icons", () => {
  has(tsx('import { ShieldCheck, Clock } from "lucide-react";'), "stock-icon");
  has(tsx('import { Sparkles as Ai } from "lucide-react";'), "stock-icon");
  has(tsx('import { LockClosedIcon } from "@heroicons/react/24/outline";'), "stock-icon");
  has(tsx('import {\n  Trophy,\n} from "lucide-react";'), "stock-icon");
  none(tsx('import { Clock, Bug, Clock3 } from "lucide-react";'));
  none(tsx('import { Shield } from "./my-shield";'));
});

test("labels, type and theme", () => {
  has(tsx('<p className="text-xs uppercase tracking-widest text-ink-3">At a glance</p>'), "eyebrow-label");
  has(tsx('<p className="font-mono uppercase">Status</p>'), "mono-caps");
  none(tsx('<p className="text-xs text-ink-3">Updated today</p>'));
  has(tsx('<h1 className="text-8xl" />'), "display-type");
  has(tsx('<h1 className="text-[120px]" />'), "display-type");
  has(css("h1 { font-size: 8rem; }"), "display-type");
  has(css("h1 { -webkit-text-stroke: 1px #000; }"), "display-type");
  none(tsx('<h1 className="text-6xl text-[48px]" />'));
  has(tsx('<ThemeProvider attribute="class" defaultTheme="dark">'), "dark-default");
  none(tsx('<ThemeProvider attribute="class" defaultTheme="light">'));
  has(tsx('<button className="focus:outline-none" />'), "focus-removed");
  none(tsx('<button className="focus-visible:outline-none focus-visible:ring-2" />'));
});

test("findings carry the line", () => {
  const f = scan("web/a.tsx", 'const a = 1;\n\n<div className="animate-ping" />');
  assert.equal(f[0].line, 3);
  assert.equal(f[0].match, "animate-ping");
});
