"use client";

// The incident page's actions (#23): what a reader does with an incident, in one place. The
// owner, 2026-12-01: "easy to act on and share", with "an actions menu"; 2026-12-02, after the
// Gamma item page: one primary action. That is watching the organisation (kept in this browser),
// or, with no organisation, reading the first report. Beside it, as hairline pills: share the
// incident's own page and copy a plain summary to paste into a chat or an email. Reporting a
// problem sits under the timeline, where a reader notices one (ReportProblem); the sources are a
// section of the page, so they need no button.
import { Check, ExternalLink, Eye, Flag, Share } from "lucide-react";

import { CopyIcon } from "@/components/bencho-pro/copy-icon";
import { useEffect, useId, useRef, useState } from "react";

import { command, primary } from "@/components/log/controls";
import { copyText, copyWithSelection, shareOrCopy } from "@/components/feed/post-actions";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { REPORT_REASONS, type ReportReason } from "@/lib/api";
import type { FeedItem } from "@/lib/feed";
import { answer, GUIDANCE_LABEL } from "@/lib/post";
import { cn } from "@/lib/utils";
import { isWatched, toggleWatch, useWatchlist } from "@/lib/watchlist";

/** The verdict and the general steps, when the page has them (v1 layouts, #29). */
export type PlainExtras = {
  verdict?: { label: string; reason: string; ai: boolean } | null;
  steps?: string[];
};

/** The incident in plain words, ready to paste: the verdict, the four answers, the steps and the link. */
export function plainSummary(item: FeedItem, url: string, extras: PlainExtras = {}): string {
  const a = answer(item);
  const { verdict, steps = [] } = extras;
  return [
    a.headline,
    verdict && `Verdict${verdict.ai ? " (AI-assessed, check it)" : ""}: ${verdict.label}. ${verdict.reason}`,
    a.what && `What happened: ${a.what.text}`,
    a.who ? `Who was hit: ${a.who}` : a.involves && `Involves: ${a.involves}`,
    a.sure && `How sure: ${a.sure.words}.`,
    a.todo && `${a.todo.kind === "source" ? "What to do (from the source)" : `${GUIDANCE_LABEL} (AI-assisted, check it)`}: ${a.todo.text}`,
    steps.length > 0 && ["General steps (not from a source, check them):", ...steps.map((s, i) => `${i + 1}. ${s}`)].join("\n"),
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
  extras,
  sharer = null,
  inServices = null,
  quiet = false,
}: {
  item: FeedItem;
  extras?: PlainExtras;
  /** A signed-in reader: Share opens the share sheet, whose link can carry their display name. */
  sharer?: { csrf: string; displayName: string | null } | null;
  /** Signed in, whether the organisation is among the reader's services: there is one list, the
   * account's, so the action adds it there rather than to this browser (the phone audit). */
  inServices?: boolean | null;
  /** Watch as a quiet hairline button, when the page's first action (a step) leads. */
  quiet?: boolean;
}) {
  const list = useWatchlist();
  const org = item.organization;
  const signedIn = Boolean(sharer);
  const [added, setAdded] = useState(Boolean(inServices));
  const watched = org ? (signedIn ? added : isWatched(list, org)) : false;
  const [said, say] = useSaid();
  const here = () => window.location.href.split("#")[0];

  const share = async () => {
    const result = await shareOrCopy({ title: answer(item).headline, url: here() });
    if (result === "copied") say("Link copied");
    else if (result === "failed") say("Could not copy the link");
  };
  const [manual, setManual] = useState<string | null>(null);
  const copySummary = async () => {
    const text = plainSummary(item, here(), extras);
    const ok = await copyText(text);
    setManual(ok ? null : text);
    say(ok ? "Summary copied" : "Copying is blocked in this browser. The summary is below: select it and copy it.");
  };

  return (
    <div className="flex flex-col gap-2" data-slot="actions">
      <div className="flex flex-wrap items-center gap-2">
        {/* the one primary action: watch the organisation; with none, read the first report */}
        {org ? (
          <button
            type="button"
            aria-pressed={watched}
            aria-label={signedIn ? `Add ${org} to your services` : `Watch ${org}`}
            onClick={async () => {
              if (!signedIn) return toggleWatch(org);
              if (added) return;
              const r = await fetch("/api/services", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ action: "add", name: org, csrf: sharer!.csrf }),
              }).catch(() => null);
              if (r?.ok) setAdded(true);
              else say("Could not add it. Please try again.");
            }}
            data-slot="primary"
            // secondary on a phone, so the verdict and the first step are what the eye meets first
            className={cn(
              watched ? cn(command, "border-ink") : quiet ? command : primary,
              !watched && !quiet && "max-sm:border max-sm:border-ink max-sm:bg-transparent max-sm:text-ink",
            )}
          >
            {watched ? <Check aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
            {signedIn ? (watched ? `${org} is in your services` : `Add ${org} to your services`) : watched ? `Watching ${org}` : `Watch ${org}`}
          </button>
        ) : (
          item.url && (
            <a href={item.url} target="_blank" rel="noopener noreferrer" data-slot="primary" className={cn(primary, "max-sm:border max-sm:border-ink max-sm:bg-transparent max-sm:text-ink")}>
              <ExternalLink aria-hidden className="size-4" />
              Read the first report
            </a>
          )
        )}
        <ul aria-label="Actions" className="flex flex-wrap gap-2">
          <li>
            {sharer ? (
              <ShareSheet event={Number(item.id)} title={answer(item).headline} sharer={sharer} say={say} />
            ) : (
              <button type="button" onClick={share} className={cn(command, "pointer-coarse:h-11")}>
                <Share aria-hidden className="size-4" />
                Share
              </button>
            )}
          </li>
          <li>
            <button type="button" onClick={copySummary} className={cn(command, "pointer-coarse:h-11")} data-copied={said === "Summary copied" || undefined} data-slot="copy-summary">
              <CopyIcon className="size-4 flex-none" />
              {said === "Summary copied" ? "Copied" : "Copy a plain summary"}
            </button>
          </li>
        </ul>
      </div>
      <p role="status" className="min-h-5 text-[0.8125rem] leading-5 text-ink-2 empty:min-h-0">
        {said ?? ""}
      </p>
      {manual && (
        // copying refused: the text itself, selected, to copy by hand
        <label className="mt-1 flex max-w-[560px] flex-col gap-1.5 text-[0.8125rem] leading-5 text-ink-2" data-slot="manual-copy-box">
          Copying is blocked in this browser. Select the summary and copy it:
        <textarea
          readOnly
          value={manual}
          ref={(el) => el?.select()}
          onFocus={(e) => e.currentTarget.select()}
                    rows={6}
          className="w-full resize-y rounded-[6px] border border-rule bg-transparent p-3 text-[0.875rem] leading-5 text-ink"
          data-slot="manual-copy"
        />
        </label>
      )}
    </div>
  );
}

/** The share sheet (v1 layouts, #29, mock F): who the link says it is from, the reader's display
 * name by default or no one, then copy it or hand it to the device's share sheet. A link with a
 * name needs a display name, set in My services. */
function ShareSheet({
  event,
  title,
  sharer,
  say,
}: {
  event: number;
  title: string;
  sharer: { csrf: string; displayName: string | null };
  say: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  // a name set here, in the sheet (round 3: being sent to My services to set one was a dead end)
  const [displayName, setDisplayName] = useState(sharer.displayName);
  const [typed, setTyped] = useState("");
  const [anonymous, setAnonymous] = useState(!sharer.displayName);
  const [busy, setBusy] = useState(false);
  const name = useId();

  const make = async (): Promise<string | null> => {
    setBusy(true);
    const response = await fetch("/api/shares", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event, anonymous, csrf: sharer.csrf }),
    }).catch(() => null);
    setBusy(false);
    if (!response?.ok) return null;
    const body = (await response.json()) as { path?: string };
    return body.path ? `${window.location.origin}${body.path}` : null;
  };

  const go = async (how: "copy" | "share") => {
    const url = await make();
    if (!url) return say("Could not make the link. Please try again.");
    setOpen(false);
    if (how === "share" && typeof navigator.share === "function") {
      await navigator.share({ title, url }).catch(() => undefined);
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      say("Link copied");
    } catch {
      say(copyWithSelection(url) ? "Link copied" : "Could not copy the link");
    }
  };

  const option = (on: boolean) =>
    cn(
      "flex w-full items-start gap-3 rounded-[12px] border px-3.5 py-3 text-left transition-colors duration-(--motion-fast)",
      on ? "border-ink" : "border-rule hover:border-ink-3",
    );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={cn(command, "pointer-coarse:h-11")} data-slot="share">
        <Share aria-hidden className="size-4" />
        Share
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(380px,calc(100vw-32px))] gap-4 rounded-[16px] p-5" data-slot="share-sheet">
        <p className="text-[1.0625rem] leading-6 font-bold text-ink">Share this incident</p>
        <p className="-mt-2 text-[0.875rem] leading-5 text-ink-2">The link opens a short summary, the verdict and the steps.</p>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-[0.8125rem] leading-[1.125rem] font-medium text-ink-2">Who it says it is from</legend>
          {[
            {
              value: false,
              label: displayName ? `Shared by ${displayName}` : "Shared by you",
              hint: displayName ? "Your display name appears at the top." : "Add the name to show, below.",
              disabled: !displayName,
            },
            { value: true, label: "Share anonymously", hint: "No name. The link opens the same view.", disabled: false },
          ].map((o) => (
            <label key={String(o.value)} className={cn(option(anonymous === o.value), o.disabled && "cursor-not-allowed opacity-60")}>
              <input
                type="radio"
                name={name}
                checked={anonymous === o.value}
                disabled={o.disabled}
                onChange={() => setAnonymous(o.value)}
                className="mt-1 size-4 accent-(--c-ink)"
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-[0.9375rem] leading-[1.3125rem] font-medium text-ink">{o.label}</span>
                <span className="text-[0.8125rem] leading-[1.125rem] text-ink-3">{o.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {!displayName && (
          <form
            className="flex gap-2"
            data-slot="sheet-name"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await fetch("/api/display-name", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ display_name: typed.trim(), csrf: sharer.csrf }),
              }).catch(() => null);
              if (r?.ok) {
                setDisplayName(typed.trim());
                setAnonymous(false);
              } else say("That name cannot be used. Use letters, digits, spaces and . ' -");
            }}
          >
            <label className="sr-only" htmlFor="sheet-name">
              Your name on shared links
            </label>
            <input
              id="sheet-name"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              maxLength={40}
              placeholder="Your first name"
              className="h-10 min-w-0 flex-1 rounded-[10px] border border-rule bg-raised px-3 text-[0.9375rem] text-ink outline-none focus-visible:border-ink"
            />
            <button type="submit" disabled={!typed.trim()} className={cn(command, "h-10")}>
              Use this name
            </button>
          </form>
        )}
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => go("copy")} className={cn(primary, "h-10 flex-1 text-[0.875rem]")}>
            Copy link
          </button>
          <button type="button" disabled={busy} onClick={() => go("share")} className={cn(command, "h-10 flex-1 justify-center")}>
            Share…
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Report a problem: one reason from a short list and an optional note, sent to the team. */
export function ReportProblem({ eventId }: { eventId: number }) {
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
      <PopoverTrigger className={command}>
        <Flag aria-hidden className="size-4" />
        Report a problem
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        className="w-[min(340px,calc(100vw-32px))] gap-3 rounded-[12px] bg-raised p-4 text-ink ring-1 ring-rule"
      >
        {state === "sent" ? (
          <p className="text-[0.9375rem] leading-[1.375rem]" role="status">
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
              <legend className="mb-1 text-[0.9375rem] leading-5 font-bold">What is wrong?</legend>
              {(Object.entries(REPORT_REASONS) as [ReportReason, string][]).map(([id, label]) => (
                <label key={id} className="flex min-h-8 cursor-pointer items-center gap-2.5 text-[0.875rem] leading-5 text-ink-2">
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
              <label htmlFor={noteId} className="text-[0.8125rem] leading-[1.125rem] text-ink-3">
                Anything to add (optional)
              </label>
              <textarea
                id={noteId}
                value={note}
                maxLength={500}
                rows={3}
                onChange={(e) => setNote(e.target.value)}
                className="rounded-[8px] border border-rule bg-transparent px-2.5 py-2 text-[0.875rem] leading-5 text-ink focus-visible:border-ink focus-visible:outline-none"
              />
            </div>
            {state === "error" && (
              <p className="text-[0.8125rem] leading-[1.125rem] text-red-ink" role="alert">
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
