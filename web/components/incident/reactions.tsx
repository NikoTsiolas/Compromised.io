"use client";
// Reactions and views (v1 layouts, #29). The owner, 2026-12-02: reactions replace "like", a fixed
// set including thumbs up ("Useful") and thumbs down; signed in to react, counts visible to all;
// real view counts; no comments. Each reaction is a line icon and its word (no emoji), and a count
// shows only when someone has reacted, as views show only once there are some.
import { Eye } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import type { ReactionKind, Reactions as Counts } from "@/lib/api";
import { count, REACTIONS } from "@/lib/incident";
import { cn } from "@/lib/utils";

const pill =
  "inline-flex h-10 items-center gap-1.5 rounded-full border px-4 pointer-coarse:h-11 text-[0.9375rem] leading-5 font-medium transition-colors duration-(--motion-fast)";
const quiet =
  "inline-flex h-9 items-center gap-1 rounded-full border px-2.5 pointer-coarse:h-11 text-[0.8125rem] leading-5 transition-colors duration-(--motion-fast)";

export function Reactions({
  event,
  counts,
  mine,
  csrf,
  views,
}: {
  event: number;
  counts: Counts;
  /** The signed-in reader's reactions; null when signed out. */
  mine: ReactionKind[] | null;
  csrf: string | null;
  views: number;
}) {
  const [state, setState] = useState({ counts, mine: mine ?? [] });
  const [error, setError] = useState<string | null>(null);
  const signedIn = csrf !== null && mine !== null;

  const toggle = async (kind: ReactionKind) => {
    const on = !state.mine.includes(kind);
    const before = state;
    // shown at once, put right if the server says otherwise
    setState({
      counts: { ...state.counts, [kind]: Math.max(0, state.counts[kind] + (on ? 1 : -1)) },
      mine: on ? [...state.mine, kind] : state.mine.filter((k) => k !== kind),
    });
    setError(null);
    const response = await fetch("/api/engage", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: on ? "react" : "unreact", event, kind, csrf }),
    }).catch(() => null);
    if (!response?.ok) {
      setState(before);
      setError("That did not save. Please try again in a moment.");
      return;
    }
    const body = (await response.json()) as { reactions: Counts; my_reactions: ReactionKind[] };
    setState({ counts: body.reactions, mine: body.my_reactions });
  };

  return (
    <section aria-labelledby="reactions-title" data-slot="reactions" className="flex flex-col gap-3">
      <h2 id="reactions-title" className="text-[0.9375rem] leading-[1.375rem] font-semibold text-ink">
        Was this useful?
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <ul aria-label="Reactions" className="flex flex-wrap items-center gap-2">
          {REACTIONS.map(({ kind, label, icon: Icon }, i) => {
            const n = state.counts[kind] ?? 0;
            const pressed = state.mine.includes(kind);
            // Useful and Not useful lead (the owner's two named reactions); the rest are quieter
            const lead = i < 2;
            const look = lead ? pill : quiet;
            const inner = (
              <>
                <Icon aria-hidden className={lead ? "size-4" : "size-3.5"} strokeWidth={1.75} />
                {label}
                {n > 0 && <span className="text-[0.8125rem] text-ink-3 tabular">{count(n)}</span>}
              </>
            );
            return (
              <li key={kind} className={cn(i === 2 && "sm:ml-2")}>
                {signedIn ? (
                  <button
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => toggle(kind)}
                    data-reaction={kind}
                    className={cn(look, pressed ? "border-ink bg-raised text-ink" : lead ? "border-rule text-ink-2 hover:border-ink-3 hover:text-ink" : "border-transparent text-ink-3 hover:text-ink")}
                  >
                    {inner}
                  </button>
                ) : (
                  <span data-reaction={kind} className={cn(look, lead ? "border-rule text-ink-2" : "border-transparent text-ink-3")}>
                    {inner}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {views > 0 && (
          <p className="ml-1 inline-flex items-center gap-1.5 text-[0.8125rem] leading-5 text-ink-3 tabular" data-slot="views">
            <Eye aria-hidden className="size-4" strokeWidth={1.75} />
            {count(views)} {views === 1 ? "view" : "views"}
          </p>
        )}
      </div>
      {!signedIn && (
        <p className="text-[0.8125rem] leading-[1.125rem] text-ink-3">
          <Link href="/sign-in" className="text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-ink">
            Sign in
          </Link>{" "}
          to react. Anyone can see the counts.
        </p>
      )}
      <p role="status" className="min-h-5 text-[0.8125rem] leading-5 text-red-ink">
        {error ?? ""}
      </p>
    </section>
  );
}
