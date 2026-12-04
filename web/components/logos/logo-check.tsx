"use client";

// The logo check's list (app/logo-check): each name's logo as the site draws it, and a count of
// how many resolve in colour, fall back to a single-colour mark, or resolve to nothing. The
// classing follows the site's own order of preference (lib/logos.ts): Brandfetch's square icon is
// the full-colour one; if it does not load and Simple Icons has a mark, that single-colour mark is
// the "monochrome fallback"; with neither, the name is set in type and counts as unresolved.
// Whether a Brandfetch icon is itself drawn in one colour (Apple's black apple) cannot be read
// here: its CDN sends no CORS header, so the page cannot look at the pixels.
import { useState } from "react";

import { cn } from "@/lib/utils";

export type CheckedName = {
  name: string;
  domain: string | null;
  fromIncidents: boolean;
  everyday: boolean;
  /** Brandfetch's icon address, or null when none is asked for. */
  icon: string | null;
  /** Simple Icons path, or null. */
  fallback: string | null;
};

type Status = "colour" | "monochrome" | "unresolved";
const LABEL: Record<Status, string> = {
  colour: "Full-colour logo",
  monochrome: "Single-colour fallback",
  unresolved: "No logo (name in type)",
};

export function LogoCheck({ names, configured }: { names: CheckedName[]; configured: boolean }) {
  // Brandfetch's answer per name: true loaded, false failed; absent while loading.
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);

  const status = (n: CheckedName): Status | null => {
    if (n.icon) {
      const ok = loaded[n.name];
      if (ok === undefined) return null;
      if (ok) return "colour";
    }
    return n.fallback ? "monochrome" : "unresolved";
  };
  const rows = names.map((n) => ({ ...n, status: status(n) }));
  const pending = rows.filter((r) => r.status === null).length;
  const count = (s: Status, part?: (r: (typeof rows)[number]) => boolean) =>
    rows.filter((r) => r.status === s && (!part || part(r))).length;
  const catalog = (r: (typeof rows)[number]) => !r.fromIncidents;
  const report = {
    checked: new Date().toISOString(),
    total: rows.length,
    catalog: {
      total: rows.filter(catalog).length,
      colour: count("colour", catalog),
      monochrome: count("monochrome", catalog),
      unresolved: count("unresolved", catalog),
    },
    fromIncidents: {
      total: rows.filter((r) => r.fromIncidents).length,
      colour: count("colour", (r) => r.fromIncidents),
      monochrome: count("monochrome", (r) => r.fromIncidents),
      unresolved: count("unresolved", (r) => r.fromIncidents),
    },
    monochrome: rows.filter((r) => r.status === "monochrome").map((r) => r.name),
    unresolved: rows
      .filter((r) => r.status === "unresolved")
      .map((r) => ({ name: r.name, domain: r.domain, fromIncidents: r.fromIncidents })),
  };

  return (
    <div className="text-ink">
      <h1 className="text-[2rem] leading-tight font-bold">Logo check</h1>
      <p className="mt-2 max-w-[65ch] text-ink-2">
        Every name the service picker offers, with the logo a reader sees for it. Open this page in an
        ordinary browser: the logo service refuses automated checks.
      </p>
      {!configured && (
        <p className="mt-4 font-bold" data-slot="check-unconfigured">
          No Brandfetch client ID is set where this page runs, so no full-colour logo can load.
        </p>
      )}
      <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-2 sm:grid-cols-4" data-slot="check-summary" data-pending={pending}>
        {(["colour", "monochrome", "unresolved"] as const).map((s) => (
          <div key={s}>
            <dt className="text-ink-3">{LABEL[s]}</dt>
            <dd className="text-[1.5rem] font-bold tabular-nums" data-count={s}>
              {count(s)}
            </dd>
          </div>
        ))}
        <div>
          <dt className="text-ink-3">Still loading</dt>
          <dd className="text-[1.5rem] font-bold tabular-nums" data-count="pending">
            {pending}
          </dd>
        </div>
      </dl>
      <p className="mt-2 text-ink-3">
        Of the catalog&apos;s {report.catalog.total}: {report.catalog.colour} in colour, {report.catalog.monochrome}{" "}
        single-colour, {report.catalog.unresolved} none. Of the {report.fromIncidents.total} known only from
        incidents: {report.fromIncidents.colour} in colour, {report.fromIncidents.unresolved} none.
      </p>
      <button
        type="button"
        className="mt-4 underline underline-offset-4"
        disabled={pending > 0}
        onClick={() => {
          void navigator.clipboard?.writeText(JSON.stringify(report, null, 2)).then(() => setCopied(true));
        }}
      >
        {pending > 0 ? "Copy the report (waiting for every logo)" : copied ? "Copied" : "Copy the report"}
      </button>
      <pre className="sr-only" data-slot="check-report">
        {pending > 0 ? "" : JSON.stringify(report)}
      </pre>

      <ul className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-4">
        {rows.map((r) => (
          <li key={r.name} className="flex flex-col items-center gap-1 text-center" data-slot="check-name" data-status={r.status ?? "pending"}>
            <span className="grid size-14 place-items-center overflow-hidden rounded-full bg-pic">
              {r.icon && loaded[r.name] !== false ? (
                // eslint-disable-next-line @next/next/no-img-element -- hotlinked as Brandfetch requires
                <img
                  src={r.icon}
                  alt=""
                  referrerPolicy="origin"
                  decoding="async"
                  className="size-full object-cover"
                  onLoad={(e) => {
                    const ok = e.currentTarget.naturalWidth > 0;
                    setLoaded((m) => ({ ...m, [r.name]: ok }));
                  }}
                  onError={() => setLoaded((m) => ({ ...m, [r.name]: false }))}
                  ref={(el) => {
                    // settled before hydration: read it once
                    if (el?.complete && loaded[r.name] === undefined) {
                      const ok = el.naturalWidth > 0;
                      queueMicrotask(() => setLoaded((m) => (r.name in m ? m : { ...m, [r.name]: ok })));
                    }
                  }}
                />
              ) : r.fallback ? (
                <svg viewBox="0 0 24 24" className="size-[26px] fill-ink" aria-hidden>
                  <path d={r.fallback} />
                </svg>
              ) : null}
            </span>
            <span className="text-[0.8125rem] leading-4">{r.name}</span>
            <span className={cn("text-[0.6875rem] leading-4", r.status === "colour" ? "text-ink-3" : "font-bold")}>
              {r.status ? LABEL[r.status] : "Loading"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
