"use client";

// The incident page's actions (#23): what a reader does with an incident, in one place. The
// owner, 2026-12-01: "easy to act on and share", with "an actions menu". Watch its organisation
// (My services, kept in this browser until accounts), share the incident's own page, copy a plain
// summary to paste into a chat or an email (the four answers and the link), open the sources, and
// report a problem with the incident. Each is a command in the page's one command style; on a
// desktop they hold in view beside the record.
import { Check, ClipboardCopy, Ellipsis, Eye, Flag, ListTree, Share } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { command } from "@/components/log/controls";
import { copyWithSelection, shareOrCopy } from "@/components/feed/post-actions";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { REPORT_REASONS, type ReportReason } from "@/lib/api";
import type { FeedItem } from "@/lib/feed";
import { answer, GUIDANCE_LABEL } from "@/lib/post";
import { cn } from "@/lib/utils";
import { isWatched, toggleWatch, useWatchlist } from "@/lib/watchlist";

/** The incident in plain words, ready to paste: the four answers and the link. */
export function plainSummary(item: FeedItem, url: string): string {
  const a = answer(item);
  return [
    a.headline,
    a.what && `What happened: ${a.what.text}`,
    a.who ? `Who was hit: ${a.who}` : a.involves && `Involves: ${a.involves}`,
    a.sure && `How sure: ${a.sure.words}.`,
    a.todo && `${a.todo.kind === "source" ? "What to do (from the source)" : `${GUIDANCE_LABEL} (AI-assisted, check it)`}: ${a.todo.text}`,
    url,
  ]
    .filter(Boolean)
    .join("\n");
}

function useSaid() {
  const [said, setSaid] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [
    said,
    (text: string) => {
      setSaid(text);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setSaid(null), 2200);
    },
  ] as const;
}

export function IncidentActions({
  item,
  eventId,
  compact = false,
}: {
  item: FeedItem;
  eventId: number;
  /** A phone: Watch and Share, the other three behind More, so the answers start in the first
   * screen. */
  compact?: boolean;
}) {
  const [more, setMore] = useState(!compact);
  const list = useWatchlist();
  const org = item.organization;
  const watched = org ? isWatched(list, org) : false;
  const [said, say] = useSaid();
  const here = () => window.location.href.split("#")[0];

  const share = async () => {
    const result = await shareOrCopy({ title: answer(item).headline, url: here() });
    if (result === "copied") say("Link copied");
    else if (result === "failed") say("Could not copy the link");
  };
  const copySummary = async () => {
    const text = plainSummary(item, here());
    try {
      await navigator.clipboard.writeText(text);
      say("Summary copied");
    } catch {
      say(copyWithSelection(text) ? "Summary copied" : "Could not copy the summary");
    }
  };

  return (
    <div className="flex flex-col gap-3" data-slot="actions">
      <ul aria-label="Actions" className={cn("flex flex-wrap gap-2", !compact && "flex-col items-stretch")}>
        {org && (
          <li>
            <button
              type="button"
              aria-pressed={watched}
              aria-label={`Watch ${org}`}
              onClick={() => toggleWatch(org)}
              className={cn(command, "w-full", watched && "border-ink")}
            >
              {watched ? <Check aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
              {watched ? `Watching ${org}` : `Watch ${org}`}
            </button>
          </li>
        )}
        <li>
          <button type="button" onClick={share} className={cn(command, "w-full")}>
            <Share aria-hidden className="size-4" />
            Share
          </button>
        </li>
        {compact && (
          <li>
            <button type="button" aria-expanded={more} onClick={() => setMore((m) => !m)} className={cn(command, "w-full")}>
              <Ellipsis aria-hidden className="size-4" />
              {more ? "Fewer" : "More"}
            </button>
          </li>
        )}
        {more && (
          <>
        <li>
          <button type="button" onClick={copySummary} className={cn(command, "w-full")}>
            <ClipboardCopy aria-hidden className="size-4" />
            Copy a plain summary
          </button>
        </li>
        <li>
          <a href="#event-timeline" className={cn(command, "w-full")}>
            <ListTree aria-hidden className="size-4" />
            Open the sources
          </a>
        </li>
        <li>
          <ReportProblem eventId={eventId} />
        </li>
          </>
        )}
      </ul>
      <p role="status" className="min-h-5 text-[13px] leading-5 text-ink-2">
        {said ?? ""}
      </p>
    </div>
  );
}

/** Report a problem: one reason from a short list and an optional note, sent to the team. */
function ReportProblem({ eventId }: { eventId: number }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  const noteId = useId();
  const send = async () => {
    if (!reason) {
      setState("error");
      setError("Choose what is wrong.");
      return;
    }
    setState("sending");
    try {
      const response = await fetch("/api/report", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ event_id: eventId, reason, note: note.trim() || undefined }),
      });
      if (response.status === 201) {
        setState("sent");
        return;
      }
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setState("error");
      setError(body?.error ?? "The report could not be sent. Please try again.");
    } catch {
      setState("error");
      setError("The report could not be sent. Please try again.");
    }
  };
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o && state === "sent") {
          setState("idle");
          setReason(null);
          setNote("");
        }
      }}
    >
      <PopoverTrigger className={cn(command, "w-full")}>
        <Flag aria-hidden className="size-4" />
        Report a problem
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        className="w-[min(340px,calc(100vw-32px))] gap-3 rounded-[12px] bg-background p-4 text-ink ring-1 ring-rule"
      >
        {state === "sent" ? (
          <p className="text-[15px] leading-[22px]" role="status">
            Thank you. The report is with the team; nothing about you was sent with it.
          </p>
        ) : (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1 text-[15px] leading-5 font-bold">What is wrong?</legend>
              {(Object.entries(REPORT_REASONS) as [ReportReason, string][]).map(([id, label]) => (
                <label key={id} className="flex min-h-8 cursor-pointer items-center gap-2.5 text-[14px] leading-5 text-ink-2">
                  <input
                    type="radio"
                    name="reason"
                    value={id}
                    checked={reason === id}
                    onChange={() => setReason(id)}
                    className="size-4 accent-(--c-ink)"
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-col gap-1">
              <label htmlFor={noteId} className="text-[13px] leading-[18px] text-ink-3">
                Anything to add (optional)
              </label>
              <textarea
                id={noteId}
                value={note}
                maxLength={500}
                rows={3}
                onChange={(e) => setNote(e.target.value)}
                className="rounded-[8px] border border-rule bg-background px-2.5 py-2 text-[14px] leading-5 text-ink focus-visible:border-ink focus-visible:outline-none"
              />
            </div>
            {state === "error" && (
              <p className="text-[13px] leading-[18px] text-red-ink" role="alert">
                {error}
              </p>
            )}
            <button type="submit" disabled={state === "sending"} className={cn(command, "self-start")}>
              {state === "sending" ? "Sending…" : "Send the report"}
            </button>
          </form>
        )}
      </PopoverContent>
    </Popover>
  );
}
