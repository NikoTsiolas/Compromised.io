"use client";
// Pass it on (v1 layouts, #29, D1's "Know someone who shops there?"): the page's own link, ready
// to copy, for the person who would want to know. The link opens this page, its verdict and the
// same steps. (The share sheet that can put the sharer's name on it is a later step of #29.)
import { Link2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { CopyIcon } from "@/components/bencho-pro/copy-icon";
import { copyText } from "@/components/feed/post-actions";
import { command } from "@/components/log/controls";
import { SidePart } from "@/components/incident/side";

export function ShareBox({ path, customersOf }: { path: string; customersOf: string | null }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [refused, setRefused] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the site's own address is known only in the browser
  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const url = `${origin}${path}`;

  const copy = async () => {
    const ok = await copyText(url);
    setRefused(!ok);
    if (!ok) field.current?.select();
    setCopied(ok);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <SidePart id="event-share" title={customersOf ? `Know someone who uses ${customersOf}?` : "Know someone this concerns?"}>
      <div className="flex items-center gap-2">
        <span className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-[6px] border border-rule px-3 text-[0.8125rem] text-ink-2">
          <Link2 aria-hidden className="size-4 flex-none text-ink-3" strokeWidth={1.75} />
          {/* a field, so the link can be selected by hand when copying is refused */}
          <input
            ref={field}
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="The link to this page"
            className="min-w-0 flex-1 truncate bg-transparent font-mono outline-none"
            data-slot="share-url"
          />
        </span>
        <button type="button" onClick={copy} className={command} data-slot="copy-link" data-copied={copied || undefined}>
          <CopyIcon className="size-4 flex-none" />
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p role="status" className={refused ? "mt-2 text-[0.8125rem] leading-5 text-ink-2" : "sr-only"}>
        {copied ? "Link copied" : refused ? "Copying is blocked in this browser. The link is selected: copy it from the field." : ""}
      </p>
    </SidePart>
  );
}
