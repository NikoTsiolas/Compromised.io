# The vibe-coded guard

Written 2026-12-03 on branch `claude/vibecode-guard`, after Niko asked: "nothing vibecoded. create
hooks understanding vibecoded signs and ensuring there is none of that."

A machine check for the signs of AI-generated ("vibe coded") design in the web app's source. It
runs in two places from one rule set (`scripts/vibecode/rules.mjs`):

- **While an agent edits.** After every Edit or Write to a file under `web/`, the Claude Code hook
  `.claude/hooks/vibecode-guard.sh` checks that file. If it finds a sign, the agent is told the
  file, line, rule and what to do instead, and fixes it straight away. If the check itself cannot
  run (no `node`, a broken script), it warns and lets the edit stand.
- **On every push.** CI runs `pnpm check:vibecode` over all of `web/`, so nothing gets in another
  way.

What it reads: `.tsx .ts .jsx .js .mjs .cjs .css .svg` files under `web/`, except tests (`e2e/`,
`*.test.*`, `*.spec.*`), build tools (`web/scripts/`), configs, `licenses/` and `node_modules/`.
Comments are ignored.

## The rules

| Rule | What it catches | Do instead |
|---|---|---|
| `off-scheme-colour` | Any hue that is not `#000000`, `#3D0000`, `#950101` or `#FF0000`: hex, `rgb()`, `hsl()`, `oklch()`, colour names, and Tailwind colour classes (`purple-`, `blue-`, `teal-`, `red-500` …) | Use a scheme colour through a token in `web/app/globals.css` |
| `tinted-grey` | Greys with a hue in them: Tailwind `slate`, `gray`, `zinc`, `stone` (and `taupe`, `olive`, `mauve`, `mist`), or a hex like `#f8f9fb` | A plain grey: equal red, green and blue, or Tailwind `neutral-*` |
| `pale-tint` | A pale or see-through wash of colour behind content: `bg-red-50`, `bg-red-500/10`, `bg-destructive/20`, the soft red token, light hues like `#fef5f4`, low-alpha colours | Colour only in a small solid mark, a thin rule or the word |
| `gradient` | `bg-gradient-*`, `bg-linear-*`, `bg-radial`, `from-`/`via-` stops, CSS and SVG gradients | One flat colour |
| `gradient-text` | `bg-clip-text`, `text-transparent`, `background-clip: text` | Solid text |
| `glow` | Shadows with no offset and a blur, or a big coloured blur | Nothing, or a small offset neutral shadow or a hairline |
| `glass` | `backdrop-blur`, `backdrop-filter` | A solid ground |
| `blur-haze` | `blur-*` classes and `filter: blur()` as a layer (a blur inside a keyframe step is allowed) | A flat ground or the picture itself |
| `looping-motion` | `animate-pulse`, `-ping`, `-bounce`, `-spin`, CSS `infinite`, framer-motion `repeat: Infinity`. Only the globe is allowed, by file name, in `ALLOW` in `rules.mjs` | Move once, when something happens |
| `motion-no-reduced` | A file using framer-motion that never checks reduced motion | `useReducedMotion()` and skip the movement |
| `colour-fill` | A red, verdict or accent colour as the fill of something card-sized (padding, height, aspect ratio, large rounding) or of a CSS class named card, tile, poster, panel, block, banner, hero, ground, band, strip or cover | White or plain grey fill; colour in a mark, rule or word |
| `side-stripe` | A coloured bar 2px or thicker down one side | A mark by the heading, or a full hairline |
| `emoji-icon` | Emoji and symbols like ✓ ✨ ⚠ ★ ● in text the reader sees (© ® ™ are fine) | A lucide icon or a word |
| `stock-phrase` | Unlock, Seamless, Elevate, Supercharge, Effortless, Unleash, Empower, Revolutionize, game-changer, cutting-edge, next-level, Welcome back!, look no further, stay ahead of, dive into | Say plainly what the reader gets |
| `vague-label` | A whole label of Submit, Click here, Learn more, Read more or Get started | Name the action: "Open the article" |
| `reader-verdict` | "you are safe", "you've been compromised", "you are affected" and the like | Speak about the company's customers |
| `stock-icon` | Shield, padlock, sparkles, wand, rocket, trophy, medal, award, crown, flame icons | An icon that shows what happened, or a word |
| `eyebrow-label` | Small uppercase text with wide tracking (the label over a heading) | Drop it or use sentence case |
| `mono-caps` | Monospace and uppercase together | Monospace only for codes and numbers |
| `display-type` | Text over 6rem (`text-7xl` and up), outlined text | 6rem or less, solid |
| `dark-default` | `defaultTheme="dark"`, `forcedTheme="dark"`, `<html className="dark">` | Light by default |
| `focus-removed` | `focus:outline-none` with no `focus-visible:` ring in its place | Add a visible focus style |

The lists of phrases, labels and icons are in `scripts/vibecode/rules.mjs`, one place, kept short.

## The baseline

`web/` already broke some rules when the guard arrived (mostly the old colour tokens, from before
the scheme was set on 2026-12-03). They are recorded in `scripts/vibecode/baseline.json`, and the
check fails only on signs that are not in it. The baseline counts each sign per file, so adding a
second copy of an old sign is still caught. When `web/` is fixed, shrink it:
`node scripts/vibecode/cli.mjs --write-baseline`. Never grow it to get a change through; fix the
change instead.

On 2026-12-03 (the commit that added this page) the baseline held 93 signs in 16 files: 38 tinted
greys and 34 off-scheme colours (nearly all token definitions in `web/app/globals.css`), 15 pale
tints, 3 colour fills, 2 stock icons and 1 glass. `node scripts/vibecode/cli.mjs --all` lists every one.

## What it cannot see

Source alone cannot tell these; they still need a person or a screenshot (the checklist in
`docs/wiki/personas.md`, item numbers in brackets):

- How the page looks as a whole: a news-site look (9), empty space (10), a grid of same-size cards
  (11), cards inside cards (12), a post with no picture (13), a stack of boxed tiles (14), a
  missing back control (15), walls of text with nowhere for the eye to land (8).
- Colour that carries no meaning (7), mixed icon styles (21), icon-only buttons (22), meaningless
  section numbers (23), hero metrics (26), points, streaks and progress rings drawn by hand (16),
  hooded figures, Matrix code or threat maps in pictures (25).
- Motion driven from script: a `requestAnimationFrame` or `setInterval` loop (the scanner cannot
  tell one that settles from one that runs forever), several sections fading in the same way (29),
  and what still moves under reduced motion (28) beyond the framer-motion check.
- Contrast (31), empty, loading and error states (32), cut-off summaries and bylines (33), layout
  at 390 wide (34), jargon without an explanation (35), too many choices (36), AI text without a
  label (38).
- Colour set through a token whose value is defined elsewhere, class names built at run time, and
  a card's fill split across several strings in one `cn()` call.
