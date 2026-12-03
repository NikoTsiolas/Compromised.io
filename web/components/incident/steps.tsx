"use client";
// What to do (v1 layouts, #29, direction D1): the page's main column. The owner, 2026-12-02:
// steps are tickable and remembered, with an anonymous count of the people who did each, and "no
// progress or points". So: a plain checklist, each step with why it helps, roughly how long it
// takes and the guidance it is drawn from, and one way to mark the whole incident handled.
//
// A signed-in reader's ticks are kept on their account (and counted for others); a signed-out
// reader's stay in this browser only and are counted for no one. The general guidance always
// carries the API's own caution, which says when the playbook is an unreviewed draft (the API
// serves drafts only outside production).
import { Check, Clock3, ExternalLink, Quote } from "lucide-react";
import { useEffect, useState } from "react";

import { primary } from "@/components/event/incident-actions";
import { command } from "@/components/log/controls";
import type { Guidance, GuidanceStep, Progress } from "@/lib/api";
import { count } from "@/lib/incident";
import { cn } from "@/lib/utils";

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

export type SourceAdvice = { text: string; publisher: string; url: string };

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

  const shown = steps.filter((s) => done.includes(s.id)).length;
  const handled = steps.length > 0 && shown === steps.length;

  if (!steps.length && !advice)
    return (
      <p className="text-[17px] leading-[26px] text-ink-2" data-slot="todo" data-kind="none">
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
            <blockquote className="text-[17px] leading-[26px] text-ink">{advice.text}</blockquote>
            <figcaption className="mt-1 text-[13px] leading-[18px] text-ink-3">
              What{" "}
              <a href={advice.url} target="_blank" rel="noopener noreferrer" className="underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-ink">
                {advice.publisher}
              </a>{" "}
              says to do, in its own words
            </figcaption>
          </div>
        </figure>
      )}

      {steps.length > 0 && (
        <ol aria-label="Steps" className="flex flex-col">
          {steps.map((step) => (
            <StepRow
              key={step.id}
              step={step}
              checked={done.includes(step.id)}
              people={(base[step.id] ?? 0) + (signedIn && done.includes(step.id) ? 1 : 0)}
              onChange={(tick) => set([step.id], tick)}
            />
          ))}
        </ol>
      )}

      {guidance && (
        <p className="mt-1 flex items-start gap-2 text-[13px] leading-[19px] text-ink-3" data-slot="guidance-caution">
          {guidance.ai_assisted && <AiTag />}
          <span>{guidance.caution}</span>
        </p>
      )}

      {steps.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3" data-slot="handled">
          {handled ? (
            <>
              <p className="inline-flex items-center gap-2 text-[15px] leading-6 font-medium text-ink">
                <Check aria-hidden className="size-4" strokeWidth={2.25} />
                Handled
              </p>
              <button type="button" className={command} onClick={() => set(steps.map((s) => s.id), false)}>
                Untick all
              </button>
            </>
          ) : (
            <button type="button" className={cn(primary, "max-sm:w-full")} onClick={() => set(steps.map((s) => s.id), true)}>
              Mark as handled
            </button>
          )}
          <p className="text-[13px] leading-[18px] text-ink-3">
            {signedIn
              ? "Your ticks are kept on your account."
              : "Your ticks are kept in this browser only. Sign in to keep them and be counted."}
          </p>
        </div>
      )}
      <p role="status" className="mt-2 min-h-5 text-[13px] leading-5 text-red-ink">
        {error ?? ""}
      </p>
    </div>
  );
}

function StepRow({
  step,
  checked,
  people,
  onChange,
}: {
  step: GuidanceStep;
  checked: boolean;
  people: number;
  onChange: (tick: boolean) => void;
}) {
  const id = `step-${step.id}`;
  return (
    <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-4 border-t border-rule py-5 first:border-t-0 first:pt-1" data-step={step.id}>
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        aria-labelledby={id}
        onClick={() => onChange(!checked)}
        className={cn(
          "mt-0.5 grid size-6 place-items-center rounded-[7px] border-[1.5px] transition-colors duration-(--motion-fast)",
          checked ? "border-ink bg-ink text-background" : "border-ink-3 bg-raised hover:border-ink",
        )}
      >
        {checked && <Check aria-hidden className="size-4" strokeWidth={2.75} />}
      </button>
      <div className="min-w-0">
        <p id={id} className={cn("text-[17px] leading-6 font-medium text-balance transition-colors", checked ? "text-ink-2" : "text-ink")}>
          {step.title}
        </p>
        <p className="mt-1 text-[15px] leading-[23px] text-ink-2">{step.detail}</p>
        <p className="mt-1 text-[14px] leading-[21px] text-ink-3">
          <span className="font-medium text-ink-2">Why: </span>
          {step.why}
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] leading-[18px] text-ink-3">
          <span className="inline-flex items-center gap-1.5">
            <Clock3 aria-hidden className="size-3.5" strokeWidth={1.75} />
            {step.effort}
          </span>
          <a
            href={step.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-ink"
          >
            {step.source_name ? `From ${step.source_name}` : "Where this comes from"}
            <ExternalLink aria-hidden className="size-3" strokeWidth={1.75} />
          </a>
          {/* a real count only: nothing shown until someone has done it */}
          {people > 0 && (
            <span data-slot="done-by" className="tabular">
              {count(people)} {people === 1 ? "person has" : "people have"} done this
            </span>
          )}
        </p>
      </div>
    </li>
  );
}

/** The label on anything written or chosen with a model. */
export function AiTag() {
  return (
    <span className="inline-flex h-[18px] flex-none items-center rounded-[4px] border border-rule px-1 text-[11px] leading-none font-bold tracking-[0.02em] text-ink-2">
      AI
    </span>
  );
}
