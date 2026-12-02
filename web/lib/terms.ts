// The terms a reader meets on Compromised, each with a plain explanation (#23). The owner,
// 2026-12-01: jargon and CVE numbers stay visible, each with an explanation, plus a terminology
// section. Kept as data: the Terminology page lists them, and components/terms/term.tsx explains
// one in place wherever it appears (pointer, keyboard and touch). Written for someone who is not
// a security person; a security person should find nothing wrong in them.

export type Term = {
  id: string;
  /** How the term is written on the page. */
  term: string;
  /** Other ways it is written, matched in running text too. */
  also?: string[];
  /** One or two plain sentences. */
  plain: string;
};

export const TERMS: Term[] = [
  {
    id: "cve",
    term: "CVE",
    plain:
      "A public ID number for one security flaw, such as CVE-2026-1234, so everyone can talk about the same problem. The number says nothing about how serious it is.",
  },
  {
    id: "zero-day",
    term: "zero-day",
    also: ["zero day", "0-day"],
    plain:
      "A flaw attackers knew about and used before the maker had a fix ready. The maker had zero days to prepare.",
  },
  {
    id: "supply-chain",
    term: "supply-chain compromise",
    also: ["supply-chain attack", "supply chain attack"],
    plain:
      "Attackers break into a supplier, such as a software library, an app store package or a service provider, to reach that supplier's customers through something they already trust.",
  },
  {
    id: "ransomware",
    term: "ransomware",
    plain:
      "Malicious software that locks or steals an organisation's files, followed by a demand for money to unlock them or to keep them from being published.",
  },
  {
    id: "phishing",
    term: "phishing",
    plain:
      "Messages that pretend to come from someone you trust, to get you to click a link, type a password or send money.",
  },
  {
    id: "rce",
    term: "remote code execution",
    also: ["RCE"],
    plain:
      "A flaw that lets an attacker run their own instructions on someone else's device or server over the internet, often the most serious kind.",
  },
  {
    id: "exploit",
    term: "exploit",
    also: ["exploited", "exploitation"],
    plain:
      "To use a flaw to do something the software should not allow. A flaw that is 'being exploited' is being used in real attacks, not only in theory.",
  },
  {
    id: "patch",
    term: "patch",
    also: ["security update"],
    plain: "A fix from the maker. Installing the update that contains it closes the flaw on your device.",
  },
  {
    id: "data-breach",
    term: "data breach",
    plain:
      "Someone got into an organisation's systems without permission and took or saw information they should not have.",
  },
  {
    id: "data-leak",
    term: "data leak",
    also: ["leak"],
    plain:
      "Information was left exposed, often by mistake, such as an unprotected database. Nobody had to break in, but anyone could have found it.",
  },
  {
    id: "attacker-claim",
    term: "attacker claim",
    also: ["Claimed by attackers"],
    plain:
      "A criminal group says it hit an organisation, usually on its own leak site. Nobody independent has confirmed it yet, and such claims are sometimes false or exaggerated.",
  },
  {
    id: "confirmed",
    term: "Confirmed by the company",
    also: ["Flaw confirmed by the company"],
    plain: "The organisation itself has said, in its own words, that this happened.",
  },
  {
    id: "reported",
    term: "Reported by news outlets",
    also: ["Reported by"],
    plain:
      "Independent news outlets reported it. The more of them, the surer it is, but the organisation has not confirmed it yet.",
  },
  {
    id: "investigating",
    term: "Under investigation",
    plain: "A source says the organisation or the authorities are still looking into what happened.",
  },
  {
    id: "disputed",
    term: "Disputed",
    plain: "The organisation, or a reliable source, says the report is wrong or overstated.",
  },
];

export const termById = (id: string) => TERMS.find((t) => t.id === id);

/** A CVE identifier, explained by the CVE entry. */
export const CVE_PATTERN = /\bCVE-\d{4}-\d{4,}\b/g;

/** The term a trust label is explained by, if any. */
export function trustTerm(label: string): Term | undefined {
  if (/^Claimed by attackers/i.test(label)) return termById("attacker-claim");
  if (/confirmed by/i.test(label)) return termById("confirmed");
  if (/^Reported by/i.test(label)) return termById("reported");
  if (/^Under investigation/i.test(label)) return termById("investigating");
  if (/^Disputed/i.test(label)) return termById("disputed");
  return undefined;
}

/** Splits running text into plain parts and the terms (or CVE numbers) found in it. */
export function findTerms(text: string): ({ text: string } | { text: string; term: Term })[] {
  const words = TERMS.filter((t) => !["confirmed", "reported", "investigating", "disputed", "attacker-claim"].includes(t.id))
    .flatMap((t) => [t.term, ...(t.also ?? [])].map((w) => ({ w, t })))
    .sort((a, b) => b.w.length - a.w.length);
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    `(${CVE_PATTERN.source})|\\b(${words.map((x) => escape(x.w)).join("|")})\\b`,
    "gi",
  );
  const out: ({ text: string } | { text: string; term: Term })[] = [];
  const seen = new Set<string>();
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    const found = m[0];
    const term = m[1]
      ? termById("cve")!
      : words.find((x) => x.w.toLowerCase() === found.toLowerCase())?.t;
    // Each term is explained at its first appearance only, so a paragraph is not a field of links.
    if (!term || (seen.has(term.id) && term.id !== "cve")) continue;
    seen.add(term.id);
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: found, term });
    last = m.index! + found.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
