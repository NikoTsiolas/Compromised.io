"use client";
// An incident's steps, ticked off over Home without leaving it (the Home prototype, round 2,
// 2026-12-03). Each step has the Bencho check key, its rough time and how many people ticked it
// (real counts, hidden at zero). When the last one is ticked, "Handled" is stamped on the sheet
// (Bencho stamp) and the incident is kept as handled in this browser. Signed in, ticks are kept
// on the account as on the incident page; signed out, in this browser under the same key.
import { MessageSquare } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { CheckKey } from "@/components/bencho-pro/check-key";
import { HandledStamp } from "@/components/bencho-pro/handled-stamp";
import { VerdictTag } from "@/components/incident/verdict-tag";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { FeedItem } from "@/lib/feed";
import { count } from "@/lib/incident";
import type { LeadSteps } from "@/lib/your-home";

export const stepsKey = (id: string) => `compromised:steps:${id}`;

export function readTicks(id: string): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(stepsKey(id)) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeTicks(id: string, list: string[]) {
  try {
    if (list.length) localStorage.setItem(stepsKey(id), JSON.stringify(list));
    else localStorage.removeItem(stepsKey(id));
  } catch {
    // storage refused: the ticks last as long as the page
  }
}

/** One incident's steps, fetched once per incident; null until they arrive. */
export function useIncidentSteps(id: string | null) {
  const [data, setData] = useState<{ id: string; item: FeedItem; steps: LeadSteps | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let live = true;
    fetch(`/api/incident-steps/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((body: { item: FeedItem; steps: LeadSteps | null } | null) => {
        if (live && body) setData({ id, ...body });
      });
    return () => {
      live = false;
    };
  }, [id]);
  return data?.id === id ? data : null;
}

/** The ticks for one incident: the account's (signed in) or this browser's, and a way to change them. */
export function useTicks(id: string | null, fromAccount: string[] | null, csrf: string | null) {
  const [state, setState] = useState<{ id: string | null; list: string[] }>({ id: null, list: [] });
  useEffect(() => {
    if (!id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the ticks are known only here
    setState({ id, list: csrf ? (fromAccount ?? []) : readTicks(id) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read once per incident
  }, [id, csrf, fromAccount === null]);
  const list = state.id === id ? state.list : [];
  const [error, setError] = useState<string | null>(null);
  const set = async (step: string, on: boolean): Promise<string[]> => {
    if (!id) return list;
    const next = on ? [...new Set([...list, step])] : list.filter((s) => s !== step);
    setState({ id, list: next });
    setError(null);
    if (csrf) {
      const r = await fetch("/api/engage", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: on ? "tick" : "untick", event: Number(id), step, csrf }),
      }).catch(() => null);
      if (!r?.ok) {
        setState({ id, list });
        setError("That did not save. Please try again in a moment.");
        return list;
      }
    } else writeTicks(id, next);
    return next;
  };
  return { ticks: list, set, error };
}

export function StepsSheet({ id, csrf, onClose, onFinished }: { id: string | null; csrf: string | null; onClose: () => void; onFinished: (item: FeedItem) => void }) {
  const data = useIncidentSteps(id);
  const { ticks, set, error } = useTicks(id, data?.steps?.done ?? null, csrf);
  if (!id) return null;
  const steps = data?.steps?.steps ?? [];
  const left = steps.filter((s) => !ticks.includes(s.id)).length;
  const finished = steps.length > 0 && left === 0;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto rounded-[20px] bg-raised p-0 sm:max-w-[520px]" data-slot="steps-sheet">
        <div className="hst-tile relative flex flex-col gap-2 border-b border-rule p-5 pr-12" data-handled={finished || undefined}>
          {data?.item.verdict && <VerdictTag level={data.item.verdict.level} label={data.item.verdict.label} />}
          <DialogTitle className="text-[1.125rem] leading-6 font-bold text-ink">{data?.item.headline ?? "Loading…"}</DialogTitle>
          <DialogDescription className="text-[0.875rem] leading-5 text-ink-3">
            {steps.length ? (finished ? "Every step is done." : `${left} of ${steps.length} ${steps.length === 1 ? "step" : "steps"} to go. General advice for customers of the organisation.`) : data ? "No steps for this one yet." : " "}
          </DialogDescription>
          {finished && <HandledStamp />}
        </div>
        <ol className="flex flex-col">
          {steps.map((s) => {
            const on = ticks.includes(s.id);
            return (
              <li key={s.id} className="flex items-start gap-3 border-b border-rule px-5 py-4 last:border-b-0" data-slot="sheet-step">
                <CheckKey
                  checked={on}
                  label={s.title}
                  onChange={async (next) => {
                    const after = await set(s.id, next);
                    if (data && steps.every((x) => after.includes(x.id))) onFinished(data.item);
                  }}
                />
                <div className="min-w-0 pt-1">
                  <p className={`text-[0.9375rem] leading-[1.375rem] font-medium ${on ? "text-ink-3 line-through decoration-1" : "text-ink"}`}>{s.title}</p>
                  <p className="mt-0.5 text-[0.8125rem] leading-[1.125rem] text-ink-3">
                    {s.effort}
                    {s.doneBy > 0 && ` · ${count(s.doneBy)} ${s.doneBy === 1 ? "person has" : "people have"} done this`}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
        {data && (
          <p className="border-t border-rule px-5 pt-3.5 text-[0.8125rem] leading-[1.125rem] text-ink-3" data-slot="source-line">
            Reported by <span className="font-medium text-ink-2">{data.item.publisher}</span>: &ldquo;{data.item.headline}&rdquo;
          </p>
        )}
        {/* Comments open later (claude/comments-api): signed in, text only, held until approved. */}
        <p className="flex items-center gap-2 px-5 pt-3 text-[0.8125rem] leading-[1.125rem] text-ink-3" data-slot="comments-slot" aria-disabled="true">
          <MessageSquare aria-hidden className="size-4 flex-none" strokeWidth={1.75} />
          Comments open soon
        </p>
        <div className="flex items-center justify-between gap-3 px-5 py-3.5">
          <Link href={`/events/${id}`} className="text-[0.875rem] leading-5 font-medium text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
            Why, and the full story
          </Link>
          <p role="status" className="text-[0.8125rem] leading-5 text-red-ink empty:hidden">
            {error ?? ""}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
