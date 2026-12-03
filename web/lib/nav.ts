// The site's places (#23): the left menu on a desktop, the bottom bar and its sheet on a phone.
// The owner, 2026-12-01: "we should have the menu on the left hand side similar to how Perplexity
// has theirs". Themes are views of the incidents by what a reader should do about them; each has
// one line saying what it holds (a widget without a one-line purpose is not allowed site-wide).

export type Place =
  | "home"
  | "everything"
  | "my-services"
  | "teams"
  | "trends"
  | "terminology"
  | "about"
  | "account"
  | "search"
  | `theme:${string}`;

export type Theme = {
  id: string;
  label: string;
  /** What it holds, in one line. */
  purpose: string;
  /** The API's feed tab it reads; null for a theme with no sources yet. */
  tab: string | null;
};

export const THEMES: Theme[] = [
  {
    id: "breaches",
    label: "Data breaches",
    purpose: "Organisations whose systems were broken into or whose customers' data was exposed.",
    tab: "breaches",
  },
  {
    id: "ransomware",
    label: "Ransomware",
    purpose: "Attacks that lock or steal an organisation's files for money, and attackers' own claims.",
    tab: "ransomware",
  },
  {
    id: "being-exploited",
    label: "Being exploited",
    purpose: "Flaws attackers are known to have used in real attacks, in products people use.",
    tab: "under-attack",
  },
  {
    id: "update-now",
    label: "Update now",
    purpose: "Fixes to install for flaws in apps, phones and devices people use.",
    tab: "update-now",
  },
  {
    id: "scams",
    label: "Scams and warnings",
    purpose: "Warnings about scams and fraud campaigns from consumer-protection sources.",
    tab: null,
  },
  {
    id: "research",
    label: "Research",
    purpose: "How attacks work, from security researchers: background, not incidents.",
    tab: "research",
  },
];

export const themeById = (id: string) => THEMES.find((t) => t.id === id);
