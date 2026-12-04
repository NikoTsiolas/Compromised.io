"use client";
// Reads the token from the fragment and posts it on the reader's press (app/email/never).
import { useEffect, useState } from "react";

import { primary } from "@/components/log/controls";

export function NeverEmail() {
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "done" | "error">("idle");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the fragment is known only in the browser
    setToken(new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
  }, []);
  const go = async () => {
    const r = await fetch("/api/email/never", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) }).catch(() => null);
    setState(r?.ok ? "done" : "error");
  };
  return (
    <section className="max-w-[60ch] py-6" aria-labelledby="never-title" data-slot="never">
      <h1 id="never-title" className="text-[1.875rem] leading-9 font-semibold tracking-[-0.02em] text-ink">
        {state === "done" ? "Done" : "Never invite this address again"}
      </h1>
      {state === "done" ? (
        <p role="status" className="mt-3 text-[1.0625rem] leading-[1.625rem] text-ink-2">
          This address is off every team&rsquo;s list, and no team can invite it again.
        </p>
      ) : (
        <>
          <p className="mt-3 text-[1.0625rem] leading-[1.625rem] text-ink-2">
            Someone added this address to a team&rsquo;s weekly email. If you don&rsquo;t know them or don&rsquo;t want these invitations, press the
            button and we will never send this address another one.
          </p>
          <button type="button" onClick={go} disabled={!token} className={`${primary} mt-5`}>
            Never invite this address
          </button>
          {(state === "error" || token === "") && (
            <p role="alert" className="mt-3 text-[0.9375rem] leading-[1.375rem] text-red-ink">
              This link is not valid. Use the link in the invitation email itself.
            </p>
          )}
        </>
      )}
    </section>
  );
}
