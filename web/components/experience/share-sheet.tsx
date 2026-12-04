"use client";
// Share from a story card (the Home prototype, 2026-12-03): the incident's share card (a picture
// with its brand tile, its verdict and three things to do, app/share-card/[id]) to save or send,
// and the incident's own link to copy. Neither says which services the sender uses.
import { Download, Share2 } from "lucide-react";

import { CopyIcon } from "@/components/bencho-pro/copy-icon";
import { useEffect, useRef, useState } from "react";

import { copyText } from "@/components/feed/post-actions";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { FeedItem } from "@/lib/feed";

const button =
  "inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-[0.875rem] leading-5 font-medium transition-colors duration-(--motion-fast)";

export function ShareSheet({ item, onClose }: { item: FeedItem | null; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [refused, setRefused] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the browser's share sheet is known only here
  useEffect(() => setCanShare(typeof navigator !== "undefined" && "share" in navigator), []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!item) return null;
  const url = typeof window === "undefined" ? `/events/${item.id}` : `${window.location.origin}/events/${item.id}`;
  const card = `/share-card/${item.id}`;

  const copy = async () => {
    const ok = await copyText(url);
    setRefused(!ok);
    setCopied(ok);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-4 rounded-[18px] bg-raised p-5 sm:max-w-[560px]" data-slot="share-sheet">
        <div>
          <DialogTitle className="text-[1.125rem] leading-6 font-bold text-ink">Pass it on</DialogTitle>
          <DialogDescription className="mt-1 text-[0.875rem] leading-5 text-ink-3">
            The card shows the incident, its verdict for customers in general and what to do. It never shows which services you use.
          </DialogDescription>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- our own generated card, shown as made */}
        <img
          src={card}
          width={1200}
          height={630}
          alt={`Share card: ${item.organization ?? "an incident"}, ${item.verdict?.label ?? "not yet assessed"}, and what to do`}
          className="aspect-[1200/630] h-auto w-full rounded-[12px] border border-rule bg-surface"
          data-slot="share-card"
        />
        <div className="flex flex-wrap gap-2">
          <a href={card} download={`compromised-${item.id}.png`} className={`${button} bg-ink text-background hover:bg-ink-2`} data-slot="save-card">
            <Download aria-hidden className="size-4" />
            Save the card
          </a>
          <button type="button" onClick={copy} className={`${button} border border-rule text-ink hover:border-ink-3`} data-slot="copy-link" data-copied={copied || undefined}>
            <CopyIcon className="size-4 flex-none" />
            {copied ? "Copied" : "Copy link"}
          </button>
          {canShare && (
            <button
              type="button"
              onClick={() => navigator.share({ title: item.headline, url }).catch(() => undefined)}
              className={`${button} border border-rule text-ink hover:border-ink-3`}
            >
              <Share2 aria-hidden className="size-4" />
              Send…
            </button>
          )}
        </div>
        <p role="status" className={refused ? "text-[0.8125rem] leading-5 text-ink-2" : "sr-only"}>
          {copied ? "Link copied" : refused ? "Copying is blocked in this browser. Select the link and copy it:" : ""}
        </p>
        {refused && (
          <input readOnly value={url} ref={(el) => el?.select()} onFocus={(e) => e.currentTarget.select()} aria-label="The link, to select and copy" className="h-10 w-full rounded-[6px] border border-rule bg-transparent px-3 font-mono text-[0.8125rem] text-ink" data-slot="manual-copy" />
        )}
      </DialogContent>
    </Dialog>
  );
}
