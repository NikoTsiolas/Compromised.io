"use client";
// What to do (v1 layouts, #29, direction D1): the page's main column. The owner, 2026-12-02:
// steps are tickable and remembered, with an anonymous count of the people who did each, and "no
// progress or points". So: a plain checklist, each step with why it helps, roughly how long it
// takes and the guidance it is drawn from, and one way to mark them all done. Since the owner's
// review of 2026-12-02 the list is the Bencho progress tracker (components/bencho-pro/).
//
// A signed-in reader's ticks are kept on their account (and counted for others); a signed-out
// reader's stay in this browser only and are counted for no one. The general guidance always
// carries the API's own caution, which says when the playbook is an unreviewed draft (the API
// serves drafts only outside production).
import { Quote } from "lucide-react";
import { useEffect, useState } from "react";

import { ProgressTracker } from "@/components/bencho-pro/progress-tracker";
import { isNote, type Guidance, type Progress } from "@/lib/api";

const storeKey = (event: number) => `compromised:steps:${event}`;

function readLocal(event: number): string[] {
  try {
    const raw = localStorage.getItem(storeKey(event));
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeLocal(event: number, done: string[]) {
  try {
    if (done.length) localStorage.setItem(storeKey(event), JSON.stringify(done));
    else localStorage.removeItem(storeKey(event));
  } catch {
    // storage blocked: the ticks last as long as the page
  }
}

export type SourceAdvice = { text: string; publisher: string; url: string; plain?: string | null };

export function Steps({
  event,
  guidance,
  advice,
  progress,
  csrf,
}: {
  event: number;
  guidance: Guidance | null;
  advice: SourceAdvice | null;
  /** The signed-in reader's ticks; null when signed out. */
  progress: Progress | null;
  /** Present only for a signed-in reader. */
  csrf: string | null;
}) {
  const steps = guidance?.steps ?? [];
  const signedIn = csrf !== null;
  const [done, setDone] = useState<string[]>(progress?.done ?? []);
  // what each step's count was when the page was drawn, without this reader's own tick
  const [base] = useState(() =>
    Object.fromEntries(steps.map((s) => [s.id, Math.max(0, (s.done_by ?? 0) - (progress?.done.includes(s.id) ? 1 : 0))])),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- this browser's ticks are read after hydration
    if (!signedIn) setDone(readLocal(event));
  }, [event, signedIn]);

  const send = async (step: string, tick: boolean) => {
    const response = await fetch("/api/engage", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: tick ? "tick" : "untick", event, step, csrf }),
    }).catch(() => null);
    return response?.ok ?? false;
  };

  const set = async (ids: string[], tick: boolean) => {
    const before = done;
    const next = tick ? [...new Set([...done, ...ids])] : done.filter((d) => !ids.includes(d));
    setDone(next);
    setError(null);
    if (!signedIn) return writeLocal(event, next);
    const results = await Promise.all(ids.map((id) => send(id, tick)));
    if (results.some((ok) => !ok)) {
      setDone(before);
      setError("That did not save. Please try again in a moment.");
    }
  };


  if (!steps.length && !advice)
    return (
      <p className="text-[1.0625rem] leading-[1.625rem] text-ink-2" data-slot="todo" data-kind="none">
        No source has said what to do yet, and there is no general guidance for this kind of event.
      </p>
    );

  return (
    <div className="flex flex-col" data-slot="todo" data-kind={steps.length ? "guidance" : "source"}>
      {advice && (
        // a source's own words come first, quoted as theirs
        <figure className="flex gap-3 border-t border-rule py-5 first:border-t-0 first:pt-0" data-slot="source-advice">
          <Quote aria-hidden className="mt-1 size-5 flex-none text-ink-3" strokeWidth={1.75} />
          <div className="min-w-0">
            {/* in plain words when the API has them; the source's own words a press away */}
            <blockquote className="text-[1.0625rem] leading-[1.625rem] text-ink">{advice.plain ?? advice.text}</blockquote>
            {advice.plain && advice.plain !== advice.text && (
              <details className="mt-1 text-[0.8125rem] leading-[1.125rem] text-ink-3">
                <summary className="cursor-pointer hover:text-ink">In the source&rsquo;s own words</summary>
                <p className="mt-1">&ldquo;{advice.text}&rdquo;</p>
              </details>
            )}
            <figcaption className="mt-1 text-[0.8125rem] leading-[1.125rem] text-ink-3">
              What{" "}
              <a href={advice.url} target="_blank" rel="noopener noreferrer" className="underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-ink">
                {advice.publisher}
              </a>{" "}
              says to do, in its own words
            </figcaption>
          </div>
        </figure>
      )}

      {guidance && steps.length > 0 && (
        // who wrote these, before them (the phone audit: "From NCSC" on each step read as the
        // source's own advice): general steps from public guidance, chosen by rules or a model
        <p className="mb-3 flex items-start gap-2 text-[0.875rem] leading-[1.3125rem] text-ink-2" data-slot="guidance-caution">
          {guidance.ai_assisted && <AiTag />}
          <span>
            General steps for this kind of incident from {sourcesOf(steps)}, not from the reports
            {guidance.ai_assisted ? ", chosen with AI" : ""}.{" "}
            {guidance.reviewed ? "Check them before you act." : "A draft we have not reviewed yet: check before you act."}
          </span>
        </p>
      )}
      {steps.length > 0 && (
        <ProgressTracker
          steps={steps.map((step) => ({
            id: step.id,
            title: step.title,
            detail: step.detail,
            why: step.why,
            effort: step.effort,
            // a step that takes no time is something to keep in mind, not to tick (the round 2
            // audit: "Wait for … to say what was taken" as a tickbox read as busywork)
            note: isNote(step),
            sourceUrl: step.source_url,
            sourceName: step.source_name,
            people: (base[step.id] ?? 0) + (signedIn && done.includes(step.id) ? 1 : 0),
          }))}
          done={done}
          onToggle={(ids, tick) => void set(ids, tick)}
          kept={signedIn ? "Kept on your account" : "Kept in this browser only"}
        />
      )}
      <p role="status" className="mt-2 min-h-5 text-[0.8125rem] leading-5 text-red-ink">
        {error ?? ""}
      </p>
    </div>
  );
}

/** "NCSC (UK) and US Federal Trade Commission guidance": the public guidance the steps come from. */
function sourcesOf(steps: { source_name?: string }[]): string {
  const names = [...new Set(steps.map((s) => s.source_name).filter((n): n is string => Boolean(n)))];
  if (!names.length) return "public guidance";
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `${list} guidance`;
}

/** The label on anything written or chosen with a model. */
export function AiTag() {
  return (
    <span className="inline-flex h-[18px] flex-none items-center rounded-[4px] border border-rule px-1 text-[0.6875rem] leading-none font-bold tracking-[0.02em] text-ink-2">
      AI
    </span>
  );
}
