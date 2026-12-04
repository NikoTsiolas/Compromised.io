// Finds vibe-coded signs in one source file. Pure: text in, findings out.
// Rules and lists: rules.mjs. Command line, baseline and file walking: cli.mjs.
import {
  RULES, SCHEME_HEX, TW_CHROMATIC, TW_TINTED_GREYS, HUE_TOKEN, TW_HUE_TOKEN, STOCK_PHRASES,
  VAGUE_LABELS, READER_VERDICTS, CAPITALISED_ONLY, STOCK_ICONS, ICON_SOURCES, ICON_SYMBOLS, ALLOW, SCAN_EXT,
  SKIP_DIRS, SKIP_FILES,
} from "./rules.mjs";

/** Is this repo-relative path (forward slashes) one the guard reads? */
export function inScope(rel) {
  if (!rel.startsWith("web/") || !SCAN_EXT.test(rel) || SKIP_FILES.test(rel)) return false;
  return !rel.split("/").slice(1, -1).some((d) => SKIP_DIRS.has(d));
}

// ---------------------------------------------------------------- source views
// code:    the source with comments blanked (strings kept), same length, newlines kept.
// prose:   only what a reader could see: string contents and JSX text; the rest blanked.
// strings: [{start, end}] spans of string contents (JS) or rule blocks (CSS).
function blank(s) { return s.replace(/[^\n]/g, " "); }

function viewsJs(src) {
  const code = src.split("");
  const strings = [];
  const n = src.length;
  let i = 0;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === "/" && d === "/") {
      let j = i; while (j < n && src[j] !== "\n") code[j++] = " ";
      i = j; continue;
    }
    if (c === "/" && d === "*") {
      let j = i; while (j < n && !(src[j] === "*" && src[j + 1] === "/")) { if (src[j] !== "\n") code[j] = " "; j++; }
      if (j < n) { code[j] = " "; code[j + 1] = " "; }
      i = j + 2; continue;
    }
    if (c === '"' || c === "'") {
      // A quote that reaches the end of the line is an apostrophe in JSX text, not a string.
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
      if (src[j] === c) { strings.push({ start: i + 1, end: j }); i = j + 1; } else i++;
      continue;
    }
    if (c === "`") {
      let j = i + 1, depth = 0;
      while (j < n) {
        if (src[j] === "\\") { j += 2; continue; }
        if (depth === 0 && src[j] === "`") break;
        if (src[j] === "$" && src[j + 1] === "{") { depth++; j += 2; continue; }
        if (depth > 0 && src[j] === "}") depth--;
        j++;
      }
      strings.push({ start: i + 1, end: j }); i = j + 1; continue;
    }
    i++;
  }
  const codeStr = code.join("");
  const prose = blank(src).split("");
  for (const s of strings) for (let k = s.start; k < s.end; k++) prose[k] = src[k];
  // JSX text: between a tag's ">" and the next "<" or "{" (not "=>" or "->").
  const outside = codeStr.split("");
  for (const s of strings) for (let k = s.start; k < s.end; k++) if (outside[k] !== "\n") outside[k] = " ";
  const o = outside.join("");
  const jsx = /(?<![=\-])>([^<>{}]+?)(?=<|\{)/g;
  let m;
  while ((m = jsx.exec(o))) {
    const st = m.index + 1;
    for (let k = st; k < st + m[1].length; k++) prose[k] = src[k];
  }
  return { code: codeStr, prose: prose.join(""), strings };
}

function viewsCss(src) {
  const code = src.replace(/\/\*[\s\S]*?\*\//g, blank);
  const strings = [];
  const block = /[^{}]*\{[^{}]*\}/g;
  let m;
  while ((m = block.exec(code))) strings.push({ start: m.index, end: m.index + m[0].length });
  return { code, prose: code, strings };
}

function viewsSvg(src) {
  const code = src.replace(/<!--[\s\S]*?-->/g, blank);
  return { code, prose: code, strings: [] };
}

// ---------------------------------------------------------------- colour
function hexToRgba(h) {
  h = h.toLowerCase();
  if (h.length === 3 || h.length === 4) h = h.split("").map((c) => c + c).join("");
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
  return [r, g, b, a];
}
const hex2 = (v) => Math.round(v).toString(16).padStart(2, "0");

/** null when the colour is allowed, else the rule it breaks. */
export function judgeRgb(r, g, b, a = 1) {
  if (r === g && g === b) return null; // a plain grey, black or white, at any alpha
  const spread = Math.max(r, g, b) - Math.min(r, g, b);
  const inScheme = SCHEME_HEX.includes(hex2(r) + hex2(g) + hex2(b));
  if (inScheme) return a < 0.5 ? "pale-tint" : null;
  if (a <= 0.35) return "pale-tint";
  if (Math.min(r, g, b) >= 200 && spread > 8) return "pale-tint"; // a light wash of a hue
  if (spread <= 16) return "tinted-grey";
  return "off-scheme-colour";
}

function hslToRgb(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const f = (n) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0) * 255, f(8) * 255, f(4) * 255].map(Math.round);
}

function num(v) {
  if (v == null) return NaN;
  if (v.endsWith("%")) return parseFloat(v);
  return parseFloat(v);
}
function alphaOf(v) {
  if (v == null) return 1;
  return v.endsWith("%") ? parseFloat(v) / 100 : parseFloat(v);
}

function judgeFunction(fn, args) {
  const p = args.trim().split(/[\s,/]+/).filter(Boolean);
  if (p.some((x) => !/^-?[\d.]+(?:%|deg|turn|rad)?$|^none$/.test(x))) return null; // var() or calc(): not a literal
  fn = fn.toLowerCase();
  if (fn === "rgb" || fn === "rgba") {
    const c = p.slice(0, 3).map((x) => (x.endsWith("%") ? parseFloat(x) * 2.55 : parseFloat(x)));
    return judgeRgb(Math.round(c[0]), Math.round(c[1]), Math.round(c[2]), alphaOf(p[3]));
  }
  if (fn === "hsl" || fn === "hsla") {
    const [r, g, b] = hslToRgb(num(p[0]), num(p[1]), num(p[2]));
    return judgeRgb(r, g, b, alphaOf(p[3]));
  }
  if (fn === "oklch" || fn === "lch") {
    const c = num(p[1]);
    const grey = fn === "oklch" ? (p[1].endsWith("%") ? c <= 1 : c <= 0.004) : c <= 0.5;
    return grey ? null : alphaOf(p[3]) <= 0.35 ? "pale-tint" : "off-scheme-colour";
  }
  if (fn === "oklab" || fn === "lab") {
    const lim = fn === "oklab" ? 0.004 : 0.5;
    return Math.abs(num(p[1])) <= lim && Math.abs(num(p[2])) <= lim ? null : "off-scheme-colour";
  }
  return null;
}

// ---------------------------------------------------------------- helpers
const NAMED = "orange|yellow|green|blue|purple|pink|violet|indigo|cyan|teal|lime|magenta|fuchsia|gold|navy|maroon|olive|aqua|coral|crimson|tomato|orchid|salmon|turquoise|chartreuse|lavender|plum|skyblue|royalblue|hotpink|darkred|firebrick";
const TW_UTIL = "bg|text|border(?:-[xytrblse])?|outline|ring|ring-offset|inset-ring|shadow|inset-shadow|drop-shadow|text-shadow|fill|stroke|from|via|to|decoration|divide|accent|caret|placeholder";
const twPalette = new RegExp(
  `(?<![\\w\\[-])(${TW_UTIL})-(${[...TW_CHROMATIC, ...TW_TINTED_GREYS].join("|")})-(50|[1-9]00|950)(?:\\/(\\d+|\\[[\\d.]+%?\\]))?(?![\\w-])`, "g");
const TOKEN_FILL = new RegExp(
  `(?<![\\w-])bg-(?:${TW_HUE_TOKEN.source}|\\[(?:var\\((?:${HUE_TOKEN.source})\\)|#(?:3d0000|950101|ff0000|f00)\\b)[^\\]]*\\])(?![\\w/-])`, "i");
const CARD_LIKE = /(?<![\w-])(?:p-(?:[4-9]|1\d|\[)|py-(?:[3-9]|1\d)|min-h-|aspect-|h-(?:2[4-9]|[3-9]\d|\[(?:[89]\d|[1-9]\d\d)px\])|rounded-(?:xl|2xl|3xl))/;

function lineOf(starts, idx) {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= idx) lo = mid; else hi = mid - 1; }
  return lo + 1;
}
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function wordList(list) {
  return new RegExp(`(?<![\\w-])(?:${list.map(escapeRe).join("|")})(?![\\w-])`, "gi");
}
const PHRASE_RE = wordList(STOCK_PHRASES.map((p) => p.replace(/!$/, "")));
const VERDICT_RE = wordList(READER_VERDICTS);
const EMOJI_RE = new RegExp(`(?:(?![©®™])\\p{Extended_Pictographic}|[${ICON_SYMBOLS}])\\uFE0F?`, "gu");

function shadowLayers(value) { // split on top-level commas
  const out = []; let depth = 0, cur = "";
  for (const ch of value) {
    if (ch === "(") depth++; else if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur); cur = ""; } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}
function isGlowLayer(layer) {
  if (/\binset\b/.test(layer)) return false;
  const lens = [...layer.replace(/\([^()]*\)/g, " ").matchAll(/(?<![\w#.-])(-?[\d.]+)(px|rem|em)?(?![\w%])/g)].map((m) => parseFloat(m[1]) * (m[2] === "rem" || m[2] === "em" ? 16 : 1));
  if (lens.length < 3) return false;
  const [x, y, blur] = lens;
  if (x === 0 && y === 0 && blur > 0) return true;
  // a coloured haze: a big blur in a hue
  const hued = HUE_TOKEN.test(layer) || /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(/i.test(layer) && colourInText(layer);
  return hued && blur >= 16;
}
function colourInText(t) {
  for (const m of t.matchAll(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi)) {
    const [r, g, b] = hexToRgba(m[1]); if (judgeRgb(r, g, b) !== null) return true;
  }
  for (const m of t.matchAll(/\b(rgba?|hsla?|oklch)\(([^()]*)\)/gi)) {
    const v = judgeFunction(m[1], m[2].replace(/\/\s*[\d.]+%?\s*$/, "")); if (v) return true;
  }
  return false;
}

// ---------------------------------------------------------------- scan
/**
 * scan(rel, text) -> [{file, line, rule, match}]
 * rel: repo-relative path with forward slashes (decides the file kind and the allow-list).
 */
export function scan(rel, text) {
  const kind = /\.css$/.test(rel) ? "css" : /\.svg$/.test(rel) ? "svg" : "js";
  const { code, prose, strings } = kind === "css" ? viewsCss(text) : kind === "svg" ? viewsSvg(text) : viewsJs(text);
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
  const found = [];
  const seen = new Set();
  const add = (rule, index, match) => {
    const key = rule + "@" + index;
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ file: rel, line: lineOf(starts, index), rule, match: match.trim().replace(/\s+/g, " ").slice(0, 80) });
  };
  const each = (re, src, fn) => { re.lastIndex = 0; let m; while ((m = re.exec(src))) fn(m); };

  // Colour literals: hex, functions, names.
  each(/(?<![\w&#]|href=["']|to=["']|id=["'])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g, code, (m) => {
    const [r, g, b, a] = hexToRgba(m[1]);
    const v = judgeRgb(r, g, b, a); if (v) add(v, m.index, m[0].toLowerCase());
  });
  each(/(?<![\w-])(rgba?|hsla?|oklch|oklab|lch|lab)\(([^()]*)\)/gi, code, (m) => {
    const v = judgeFunction(m[1], m[2]); if (v) add(v, m.index, m[0]);
  });
  if (kind === "css") {
    each(new RegExp(`(?<![\\w-])(?:color|background(?:-color)?|border(?:-[a-z]+)*|fill|stroke|outline(?:-color)?|text-decoration-color|caret-color|accent-color)\\s*:[^;{}]*?(?<![\\w-])(${NAMED})(?![\\w-])`, "gi"), code,
      (m) => add("off-scheme-colour", m.index + m[0].length - m[1].length, m[1]));
  } else {
    each(new RegExp(`(?<![\\w-])(?:fill|stroke|color|stopColor|stop-color)=["'](${NAMED})["']`, "gi"), code,
      (m) => add("off-scheme-colour", m.index, m[0]));
  }

  // Tailwind palette classes.
  each(twPalette, code, (m) => {
    const [, util, pal, shade, alpha] = m;
    const grey = TW_TINTED_GREYS.includes(pal);
    const a = alpha ? parseFloat(alpha.replace(/[[\]%]/g, "")) : 100;
    if (!grey && /^(bg|from|via|to)$/.test(util) && (Number(shade) <= 200 || a <= 30)) add("pale-tint", m.index, m[0]);
    else add(grey ? "tinted-grey" : "off-scheme-colour", m.index, m[0]);
  });
  // A hue token at low alpha, or the soft accent: a wash.
  each(new RegExp(`(?<![\\w-])bg-(?:${TW_HUE_TOKEN.source})\\/(\\d+)(?![\\w-])|(?<![\\w-])bg-red-soft(?![\\w-])|var\\(--c-accent-soft\\)`, "g"), code, (m) => {
    if (m[1] === undefined || Number(m[1]) <= 30) add("pale-tint", m.index, m[0]);
  });
  each(new RegExp(`color-mix\\(\\s*in\\s+\\w+\\s*,\\s*var\\((?:${HUE_TOKEN.source})\\)\\s*(\\d+)%\\s*,\\s*(?:transparent|var\\(--c-(?:bg|surface|raised|shell)\\)|#fff|white)`, "g"), code, (m) => {
    if (Number(m[1]) <= 30) add("pale-tint", m.index, m[0]);
  });

  // Gradients. Masks (a fade of transparency) and a solid one-colour "gradient" are not colour.
  each(/(?<![\w-])(?:repeating-)?(linear|radial|conic)-gradient\(/g, code, (m) => {
    const before = code.slice(Math.max(0, m.index - 24), m.index);
    if (/mask(?:-image)?\s*:\s*$|mask(?:-image)?:\[?$/.test(before)) return;
    let i = m.index + m[0].length, depth = 1;
    while (i < code.length && depth > 0) { if (code[i] === "(") depth++; else if (code[i] === ")") depth--; i++; }
    const stops = shadowLayers(code.slice(m.index + m[0].length, i - 1)).map((s) => s.replace(/\s+[\d.]+%.*$/, ""));
    if (stops.length > 1 && stops.every((s) => s === stops[0])) return;
    add("gradient", m.index, m[0]);
  });
  each(/(?<![\w-])(?:bg-gradient-to-[a-z]+|bg-(?:linear|radial|conic)(?:-[\w-]+|-\[[^\]]*\])?|(?:from|via)-(?:[a-z]+(?:-\d{2,3})?|\[[^\]]+\])(?:\/\d+)?)(?![\w-])|<(?:linear|radial)Gradient\b/g, code, (m) => {
    if (/^(?:from|via)-/.test(m[0]) && /^(?:from|via)-(?:\d|\[\d)/.test(m[0])) return; // from-10% positions only
    add("gradient", m.index, m[0]);
  });
  each(/(?<![\w-])(?:bg-clip-text|(?:-webkit-)?background-clip\s*:\s*text|text-transparent)(?![\w-])/g, code, (m) => add("gradient-text", m.index, m[0]));

  // Glow, glass and blur.
  each(/(?<![\w-])(?:box-shadow|boxShadow|text-shadow|textShadow)\s*:\s*["'`]?([^;"'`}]+)/g, code, (m) => {
    if (shadowLayers(m[1]).some(isGlowLayer)) add("glow", m.index, m[0]);
  });
  each(/(?<![\w-])(?:shadow|text-shadow|drop-shadow)-\[([^\]]+)\]/g, code, (m) => {
    if (shadowLayers(m[1].replace(/_/g, " ")).some(isGlowLayer)) add("glow", m.index, m[0]);
  });
  each(/drop-shadow\(([^()]*(?:\([^()]*\))?[^()]*)\)/g, code, (m) => {
    if (isGlowLayer(m[1] + " ")) add("glow", m.index, m[0]);
  });
  each(/(?<![\w-])(?:backdrop-blur(?:-[\w]+|-\[[^\]]+\])?|backdrop-filter\s*:|backdropFilter\s*:|-webkit-backdrop-filter\s*:)(?![\w-])/g, code, (m) => add("glass", m.index, m[0]));
  each(/(?<![\w:-])blur(?:-(?:xs|sm|md|lg|xl|2xl|3xl)|-\[[^\]]+\])?(?![\w-])(?!\s*\()/g, code, (m) => {
    if (kind === "js" && !insideString(strings, m.index)) return; // a variable named blur
    add("blur-haze", m.index, m[0]);
  });
  each(/(?<!backdrop-filter:\s*|backdropFilter:\s*["']?)(?<![\w-])blur\(\s*(?!0(?:px)?\s*\))[\d.]+(?:px|rem|em)?/g, code, (m) => {
    // a blur a word or picture arrives through (a keyframe step) is motion, not a haze layer
    if (kind === "css" && strings.some((s) => m.index >= s.start && m.index < s.end && /^\s*(?:from|to|[\d.]+%)(?:\s*,\s*(?:from|to|[\d.]+%))*\s*\{/.test(code.slice(s.start, s.end)))) return;
    add("blur-haze", m.index, m[0]);
  });

  // Looping motion.
  const loops = [];
  each(/(?<![\w-])animate-(?:pulse|ping|bounce|spin)(?![\w-])|repeat\s*:\s*(?:Infinity|Number\.POSITIVE_INFINITY)|<marquee\b|(?:iteration-?count|IterationCount)\s*:\s*["']?infinite/g, code, (m) => loops.push(m));
  if (kind === "css") each(/(?<![\w-])infinite(?![\w-])/g, code, (m) => loops.push(m));
  else each(/animation\w*\s*:\s*["'`]?[^;\n"'`]*\binfinite\b/g, code, (m) => loops.push(m));
  for (const m of loops) add("looping-motion", m.index, m[0]);

  // framer-motion without a reduced-motion check.
  if (kind === "js") {
    const imp = /from\s+["'](?:framer-motion|motion\/react)["']/.exec(code);
    if (imp && !/useReducedMotion|MotionConfig|prefers-reduced-motion|reducedMotion/.test(code)) add("motion-no-reduced", imp.index, imp[0]);
  }

  // Per class list (JS strings) or per rule block (CSS): fills, stripes, labels, focus.
  for (const s of strings) {
    const t = code.slice(s.start, s.end);
    if (kind === "js") {
      const fill = TOKEN_FILL.exec(t);
      if (fill && CARD_LIKE.test(t)) add("colour-fill", s.start + fill.index, fill[0]);
      const stripe = /(?<![\w-])border-(?:l|s|r|e)-(?:[2-8]|\[\d+px\])(?![\w-])/.exec(t);
      if (stripe && new RegExp(`(?<![\\w-])border-(?:[lsre]-)?(?:${TW_HUE_TOKEN.source}|(?:${TW_CHROMATIC.join("|")})-\\d+|\\[(?:#|var\\((?:${HUE_TOKEN.source})))`).test(t))
        add("side-stripe", s.start + stripe.index, stripe[0]);
      const up = /(?<![\w-])uppercase(?![\w-])/.exec(t);
      if (up && /(?<![\w-])tracking-(?:wide|wider|widest|\[)/.test(t) && /(?<![\w-])text-(?:xs|\[(?:[89]|1[0-2])px\]|\[0?\.[67]\d*rem\])(?![\w-])/.test(t))
        add("eyebrow-label", s.start + up.index, "uppercase tracking small text");
      if (up && /(?<![\w-])font-mono(?![\w-])/.test(t)) add("mono-caps", s.start + up.index, "font-mono uppercase");
      const off = /(?<![\w-])(?:focus|focus-visible):outline-none(?![\w-])/.exec(t);
      if (off && !/focus-visible:(?:ring|outline-(?!none)|border|shadow|underline|bg-)|focus:(?:ring|border|shadow)|focus-within:ring/.test(t))
        add("focus-removed", s.start + off.index, off[0]);
    } else if (kind === "css") {
      const sel = t.slice(0, t.indexOf("{"));
      const bg = /(?<![\w-])background(?:-color)?\s*:\s*([^;}]+)/.exec(t);
      if (bg && /card|tile|poster|panel|block|banner|hero|ground|band|strip|cover/i.test(sel) &&
          (HUE_TOKEN.test(bg[1]) || /#(?:3d0000|950101|ff0000|f00)\b/i.test(bg[1])))
        add("colour-fill", s.start + bg.index, bg[0]);
      const stripe = /(?<![\w-])border-(?:left|inline-start|right|inline-end)\s*:\s*([2-9]|\d\d)px\s+\w+\s+([^;}]+)/.exec(t);
      if (stripe && (HUE_TOKEN.test(stripe[2]) || colourInText(stripe[2]) || /#(?:3d0000|950101|ff0000)\b/i.test(stripe[2])))
        add("side-stripe", s.start + stripe.index, stripe[0]);
      const up = /text-transform\s*:\s*uppercase/.exec(t);
      if (up && /letter-spacing\s*:\s*0?\.[0-9]/.test(t) && /font-size\s*:\s*(?:(?:[89]|1[0-2])px|0?\.[67]\d*rem)/.test(t))
        add("eyebrow-label", s.start + up.index, "uppercase letter-spacing small text");
      if (up && /font-family\s*:[^;]*(?:mono|--font-mono)/.test(t)) add("mono-caps", s.start + up.index, "monospace uppercase");
      if (/:focus/.test(sel)) {
        const o = /outline\s*:\s*(?:none|0)\b/.exec(t);
        if (o && !/box-shadow|border|outline-offset/.test(t)) add("focus-removed", s.start + o.index, o[0]);
      }
    }
  }

  // Display type: over 6rem, or outlined.
  each(/(?<![\w-])text-(?:7xl|8xl|9xl)(?![\w-])|(?<![\w-])text-\[(\d+(?:\.\d+)?)(px|rem)\]/g, code, (m) => {
    if (m[1] === undefined || (m[2] === "px" ? Number(m[1]) > 96 : Number(m[1]) > 6)) add("display-type", m.index, m[0]);
  });
  each(/font-size\s*:\s*(?:clamp\([^;]*,\s*)?(\d+(?:\.\d+)?)(px|rem)\)?\s*(?:;|$|})/gm, code, (m) => {
    if (m[2] === "px" ? Number(m[1]) > 96 : Number(m[1]) > 6) add("display-type", m.index, m[0]);
  });
  each(/-webkit-text-stroke|WebkitTextStroke|(?<![\w-])text-stroke(?![\w-])/g, code, (m) => add("display-type", m.index, m[0]));

  // Dark default.
  each(/(?:defaultTheme|forcedTheme)\s*=\s*\{?\s*["']dark["']|<html[^>]*className=["'][^"']*\bdark\b/g, code, (m) => add("dark-default", m.index, m[0]));

  // Icons.
  each(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g, code, (m) => {
    if (!ICON_SOURCES.test(m[2])) return;
    let off = m.index + m[0].indexOf("{") + 1;
    for (const part of m[1].split(",")) {
      const name = part.trim().split(/\s+as\s+/)[0].replace(/^type\s+/, "");
      if (name && STOCK_ICONS.test(name.replace(/(?:Icon|Outline|Solid)$/, ""))) add("stock-icon", off + part.indexOf(name), name);
      off += part.length + 1;
    }
  });

  // Words and symbols the reader sees.
  each(EMOJI_RE, prose, (m) => add("emoji-icon", m.index, m[0]));
  // Copy: a phrase counts in a sentence, or as a whole capitalised label (not a key like "unlock").
  each(PHRASE_RE, prose, (m) => {
    const seg = segmentAt(prose, m.index);
    if (CAPITALISED_ONLY.includes(m[0].toLowerCase()) && !/^[A-Z]/.test(m[0])) return;
    if (/\s/.test(seg) || /^[A-Z]/.test(seg)) add("stock-phrase", m.index, m[0]);
  });
  each(VERDICT_RE, prose, (m) => add("reader-verdict", m.index, m[0]));
  if (kind === "js") {
    each(wordList(VAGUE_LABELS), prose, (m) => {
      if (VAGUE_LABELS.includes(segmentAt(prose, m.index))) add("vague-label", m.index, m[0]);
    });
  }

  // Allow-list.
  return found
    .filter((f) => !ALLOW.some((a) => a.file === rel && a.rule === f.rule))
    .sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule));
}

function insideString(strings, idx) {
  return strings.some((s) => idx >= s.start && idx < s.end);
}
// The run of visible text around idx, bounded by blanks of 2+ spaces or a newline.
function segmentAt(prose, idx) {
  let a = idx, b = idx;
  while (a > 0 && prose[a - 1] !== "\n" && !(prose[a - 1] === " " && prose[a - 2] === " ")) a--;
  while (b < prose.length && prose[b] !== "\n" && !(prose[b] === " " && prose[b + 1] === " ")) b++;
  return prose.slice(a, b).trim();
}

export { RULES };
