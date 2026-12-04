"use client";
// Pass it on (v1 layouts, #29, D1's "Know someone who shops there?"): the page's own link, ready
// to copy, for the person who would want to know. The link opens this page, its verdict and the
// same steps. (The share sheet that can put the sharer's name on it is a later step of #29.)
import { Link2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { CopyIcon } from "@/components/bencho-pro/copy-icon";
import { copyWithSelection } from "@/components/feed/post-actions";
import { command } from "@/components/log/controls";
import { SidePart } from "@/components/incident/side";

export function ShareBox({ path, customersOf }: { path: string; customersOf: string | null }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the site's own address is known only in the browser
  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const url = `${origin}${path}`;

  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      ok = copyWithSelection(url);
    }
    setCopied(ok);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <SidePart id="event-share" title={customersOf ? `Know someone who uses ${customersOf}?` : "Know someone this concerns?"}>
      <div className="flex items-center gap-2">
        <span className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-[6px] border border-rule px-3 text-[0.8125rem] text-ink-2">
          <Link2 aria-hidden className="size-4 flex-none text-ink-3" strokeWidth={1.75} />
          <span className="truncate font-mono" data-slot="share-url">
            {url.replace(/^https?:\/\//, "")}
          </span>
        </span>
        <button type="button" onClick={copy} className={command} data-slot="copy-link" data-copied={copied || undefined}>
          <CopyIcon className="size-4 flex-none" />
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p role="status" className="sr-only">
        {copied ? "Link copied" : ""}
      </p>
    </SidePart>
  );
}
