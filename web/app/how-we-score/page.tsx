// "How we score": the confidence formula, with every number read from the API's own constants
// (GET /v1/scoring), so the page cannot drift from the code. Set in the homepage's masthead,
// column and type (#9); no design of its own.
import type { Metadata } from "next";
import { Suspense } from "react";

import { IngestionIndicator } from "@/components/ingestion-status";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { getScoring, type Scoring } from "@/lib/api";

// The homepage's section heading ("Latest") and body text.
const H2 =
  "mt-10 border-b border-rule-strong pb-2 text-[13px] leading-4 font-medium text-ink-3";
const P = "mt-4 max-w-[68ch] text-[15px] leading-[22px] text-ink-2";
const LIST =
  "mt-4 flex max-w-[68ch] list-disc flex-col gap-2 pl-5 text-[15px] leading-[22px] text-ink marker:text-ink-3";

export const metadata: Metadata = { title: "How we score · Compromised" };

const TIER_NAMES: Record<Scoring["sources"][number]["tier"], string> = {
  official: "Official",
  press: "News outlet",
  attacker_claim: "Attacker claim",
};

export default function HowWeScore() {
  return (
    <>
      <SiteHeader current="how" />
      <main className="mx-auto max-w-[1240px] px-4 pt-8 pb-16 sm:px-6 sm:pt-10 lg:px-10">
        <h1 className="text-[26px] leading-[30px] font-bold tracking-[-0.02em] text-ink sm:text-[32px] sm:leading-[36px]">
          How we score
        </h1>
        <p className={P}>
          Every event has a label saying who reported it and a confidence score from 0 to 100. The
          score is not a measured probability: it is a fixed formula, below. It is always shown
          with its label and the names of the sources it counted. Neither the label nor the score
          is ever set by AI.
        </p>
        <Suspense fallback={<p className={P}>Loading the scoring rules…</p>}>
          <Rules />
        </Suspense>
      </main>
    </>
  );
}

async function Rules() {
  let s: Scoring;
  try {
    s = await getScoring();
  } catch {
    return <p className={P}>The scoring rules could not be loaded.</p>;
  }
  return (
    <>
      <h2 className={H2}>The formula</h2>
      <p className={P}>The strongest kind of source behind an event sets its label and its score:</p>
      <ul aria-label="Formula" className={LIST}>
        <li>Claimed by attackers, with no other coverage: {s.claim_only}.</li>
        <li>Reported by one news outlet: {s.one_outlet}.</li>
        <li>
          Each additional independent news outlet: +{s.per_extra_outlet}, up to {s.press_cap}{" "}
          without official confirmation.
        </li>
        <li>
          Confirmed by an official source (the affected company, a government agency, or a
          security company&apos;s research team): {s.official}.
        </li>
        <li>Official confirmation plus news coverage: {s.official_and_press}.</li>
        <li>Disputed or retracted by a later source: {s.disputed}.</li>
      </ul>
      <p className={P}>
        Independent means a different publisher: two articles from one outlet count once. An
        attacker&apos;s claim is upgraded only when a news outlet or an official source covers the
        same incident. &ldquo;Disputed&rdquo; is set only when a later source&apos;s headline
        explicitly says the incident was denied or retracted, or that there is no evidence of it.
      </p>

      <h2 className={H2}>Weights</h2>
      <p className={P}>
        Each source carries a weight. By default it is its kind&apos;s number above, and then the
        formula gives exactly those numbers. A source with a different weight scores its own weight
        as the base, and as an additional outlet adds {s.per_extra_outlet} times its weight divided
        by {s.one_outlet}. The cap of {s.press_cap} without official confirmation always holds.
      </p>
      <table className="mt-4 w-full max-w-[68ch] text-left text-[13px] leading-[18px]">
        <thead>
          <tr className="border-b border-rule-strong text-[13px] text-ink-3">
            <th scope="col" className="py-2 pr-4 font-medium">Source</th>
            <th scope="col" className="py-2 pr-4 font-medium">Kind</th>
            <th scope="col" className="py-2 text-right font-medium">Weight</th>
          </tr>
        </thead>
        <tbody>
          {s.sources.map((source) => (
            <tr key={source.name} className="border-b border-rule">
              <td className="py-2 pr-4 font-medium text-ink">{source.name}</td>
              <td className="py-2 pr-4 text-ink-2">{TIER_NAMES[source.tier]}</td>
              <td className="py-2 text-right font-mono text-ink tabular">{source.weight}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className={H2}>Labels</h2>
      <ul aria-label="Labels" className={LIST}>
        <li>
          &ldquo;Confirmed by the company&rdquo;: the affected company published it itself.
          &ldquo;Confirmed by a government agency&rdquo; and &ldquo;Confirmed by security
          researchers&rdquo; name who else confirmed it. &ldquo;Flaw confirmed by &hellip;&rdquo;
          means an advisory confirmed a security flaw, not that anyone was breached.
        </li>
        <li>&ldquo;Reported by N news outlets&rdquo;: news coverage only.</li>
        <li>&ldquo;Claimed by attackers, not confirmed&rdquo;: only the attackers say so.</li>
        <li>&ldquo;Disputed&rdquo;: a later source denied or retracted it.</li>
        <li>&ldquo;Under investigation&rdquo;: reserved; no rule sets it yet.</li>
      </ul>

      <h2 className={H2}>Trending</h2>
      <p className={P}>
        Trending ranks events by how many independent sources covered them recently. Every news
        outlet or official source that reported an event in the last {s.trending.window_hours}{" "}
        hours adds one point, halved for every {s.trending.half_life_hours} hours since its latest
        report on it. Attackers&apos; own claims add nothing. Nothing else counts: Compromised
        does not track views, clicks or shares.
      </p>
      <SiteFooter status={
        <Suspense fallback={null}>
            <IngestionIndicator />
          </Suspense>
      } />
    </>
  );
}
