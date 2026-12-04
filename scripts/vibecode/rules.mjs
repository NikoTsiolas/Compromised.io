// The vibe-coded signs the guard looks for in web/ source, in one place.
// Read by scan.mjs, which the Claude Code hook (.claude/hooks/vibecode-guard.sh) and the
// repository check (pnpm check:vibecode, run in CI) both call.
// Plain-words version: docs/vibecode-guard.md. Source of the rules: CLAUDE.md "Design work"
// and the vibe-coded tells checklist in docs/wiki/personas.md (items quoted as #n).

// Each rule: why it is ruled out, and what to do instead.
export const RULES = {
  "off-scheme-colour": {
    why: "a hue outside the scheme (only #000000, #3D0000, #950101, #FF0000, white and plain greys)",
    fix: "use a scheme colour through a token in web/app/globals.css",
  },
  "tinted-grey": {
    why: "a grey with a hue in it (slate, gray, zinc, stone or a near-grey hex); greys must be plain",
    fix: "use a plain grey (equal red, green and blue, or Tailwind neutral-*)",
  },
  "pale-tint": {
    why: "a pale or see-through wash of a colour behind content (#1)",
    fix: "keep colour to a small solid mark, a thin rule or the word itself; use a plain grey ground",
  },
  gradient: {
    why: "gradients are ruled out, on backgrounds, buttons, text and image overlays (#2)",
    fix: "use one flat colour",
  },
  "gradient-text": {
    why: "gradient or see-through text (#24)",
    fix: "set text in one solid colour",
  },
  glow: {
    why: "a glow: a shadow with no offset, or a coloured haze (#3, #4)",
    fix: "drop it; if something must lift, use a small offset neutral shadow or a hairline",
  },
  glass: {
    why: "frosted glass (backdrop blur) is a stock AI look",
    fix: "use a solid ground",
  },
  "blur-haze": {
    why: "a blurred layer used as decoration (#3)",
    fix: "remove the blur; use a flat ground or the picture itself",
  },
  "looping-motion": {
    why: "motion that loops: pulse, ping, bounce, spin, infinite animations (#4, #27); only the globe may loop",
    fix: "animate once, when something happens, and not at all under reduced motion",
  },
  "motion-no-reduced": {
    why: "framer-motion used without a reduced-motion check (#28)",
    fix: "read useReducedMotion() and skip the movement when it is true",
  },
  "colour-fill": {
    why: "a verdict or accent colour filling a card, tile, poster or block (CLAUDE.md colour scheme)",
    fix: "fill with white or a plain grey; carry the colour in a small mark, a rule or the word",
  },
  "side-stripe": {
    why: "a coloured bar down one side of a card (#5)",
    fix: "remove the bar; use a small mark beside the heading or a full hairline border",
  },
  "emoji-icon": {
    why: "an emoji or Unicode symbol used as an icon or decoration (#20)",
    fix: "use a lucide icon of the same stroke as the others, or a word",
  },
  "stock-phrase": {
    why: "a stock phrase typical of generated marketing copy",
    fix: "say plainly what the reader gets or does",
  },
  "vague-label": {
    why: "a control label that does not say what it does (#39)",
    fix: "name the action and its object, e.g. 'Open the article', 'Save my services'",
  },
  "reader-verdict": {
    why: "tells the reader they personally are safe, compromised, exposed or affected (#37, never bends)",
    fix: "speak about the company's customers in general",
  },
  "stock-icon": {
    why: "a stock security or reward icon: shield, padlock, sparkles, rocket, trophy, medal (#16, #25)",
    fix: "pick an icon that shows what happened, or use a word",
  },
  "eyebrow-label": {
    why: "a small capitals label with wide tracking over a heading (#18)",
    fix: "drop the label, or make it ordinary sentence-case text",
  },
  "mono-caps": {
    why: "monospace capitals used to look technical (#19)",
    fix: "keep monospace for codes and numbers only, in normal case",
  },
  "display-type": {
    why: "display text over 6rem, or outlined text (#24)",
    fix: "keep headings at or under 6rem, solid fill",
  },
  "dark-default": {
    why: "a dark default theme (ruled out in CLAUDE.md)",
    fix: "default to light; dark stays behind the toggle",
  },
  "focus-removed": {
    why: "the focus outline is removed with nothing in its place (#30)",
    fix: "add a focus-visible: ring or outline in the same class list",
  },
};

// The scheme, set by Niko on 2026-12-03 (CLAUDE.md "Colour scheme").
export const SCHEME_HEX = ["000000", "3d0000", "950101", "ff0000", "ffffff"];

// Tailwind palettes. "neutral" is the only plain grey (no hue); the other greys carry one:
// slate, gray and zinc lean blue, stone and taupe warm, olive green, mauve purple, mist teal.
export const TW_CHROMATIC = [
  "red", "orange", "amber", "yellow", "lime", "green", "emerald", "teal", "cyan", "sky",
  "blue", "indigo", "violet", "purple", "fuchsia", "pink", "rose",
];
export const TW_TINTED_GREYS = ["slate", "gray", "zinc", "stone", "taupe", "olive", "mauve", "mist"];

// Project tokens that carry a hue (used for the fill, stripe and tint rules).
export const HUE_TOKEN = /--(?:c-(?:accent|verdict|tile-(?:act|check|clear)|evidence|done|heat-[1-4]|red)|verdict|glb-mark)[\w-]*/;
export const TW_HUE_TOKEN = /(?:red-ink|red-soft|destructive)/;

// Copy: kept short on purpose. Matched as whole words, case-insensitive, in UI text only.
export const STOCK_PHRASES = [
  "unlock", "seamless", "seamlessly", "elevate", "supercharge", "supercharged", "effortless",
  "effortlessly", "unleash", "empower", "empowering", "revolutionize", "revolutionise",
  "game-changer", "game-changing", "cutting-edge", "next-level", "welcome back!",
  "look no further", "stay ahead of", "dive into", "let's dive",
];
// Matched as the whole label (case-sensitive) in UI text only.
export const VAGUE_LABELS = ["Submit", "Click here", "Learn more", "Read more", "Get started"];
// Ordinary words in security writing ("a demand for money to unlock them"): only a capitalised
// use, the start of a marketing line ("Unlock your..."), counts.
export const CAPITALISED_ONLY = ["unlock", "elevate", "empower"];
// Matched case-insensitive in UI text.
export const READER_VERDICTS = [
  "you are safe", "you're safe", "you are not affected", "you're not affected",
  "you are compromised", "you're compromised", "you have been compromised",
  "you've been compromised", "you were compromised", "you are exposed", "you're exposed",
  "you are affected", "you're affected", "you have been hacked", "you've been hacked",
  "you were hacked", "your account is safe", "your data is safe", "your data is exposed",
];
// Icon names (lucide, heroicons, react-icons), with any Icon suffix removed.
export const STOCK_ICONS = /^(?:Shield\w*|Lock\w*|Unlock\w*|Sparkles?|WandSparkles|Wand2?|Rocket|Trophy|Medal|Award|Crown|Flame)$/;
export const ICON_SOURCES = /^(?:lucide-react|@heroicons\/[\w/-]+|react-icons\/\w+|@phosphor-icons\/react|@tabler\/icons-react)$/;
// Symbols that are not emoji-presentation but read as icons. © ® ™ are fine.
export const ICON_SYMBOLS = "✓✔✗✘✕✖★☆✦✧✨⚡⚠▢□■▪●◆◇►▶❯➜➤➔⟶✅❌";

// Files that may break a rule, with the reason. One entry per file and rule, never a folder.
export const ALLOW = [
  {
    // CLAUDE.md "What Niko has ruled out": "looping motion other than the one slow globe".
    file: "web/components/bencho-pro/incident-globe/incident-globe.tsx",
    rule: "looping-motion",
    why: "the one slow globe, the only loop Niko allows (CLAUDE.md, 2026-12-03)",
  },
];

// What the guard reads. Everything else under web/ is silent (tests, tools, configs, docs).
export const SCAN_EXT = /\.(?:tsx|ts|jsx|js|mjs|cjs|css|svg)$/;
export const SKIP_DIRS = new Set(["node_modules", ".next", "e2e", "test-results", "playwright-report", "licenses", "scripts", "out", "coverage"]);
export const SKIP_FILES = /(?:\.d\.ts|\.(?:test|spec)\.[cm]?[jt]sx?|(?:^|\/)[\w.-]*\.config\.[cm]?[jt]s)$/;
