"use client";

// "Are you affected?" on the incident page (#23, the owner, 2026-12-02: "sectioned for recommended
// action, if they are affected, etc."). Who a source says was hit, each with its logo and the
// source's own words (#22: only victims, never a reporter, a vendor or a mention); with no one
// named, what the reports concern. Then the one thing we can honestly say about the reader: whether
// that organisation is among their services (signed in) or watched in this browser (signed out).
// It never tells a reader they are compromised or exposed: we cannot know that.
import Link from "next/link";

import { LogoChip } from "@/components/event/logo-chip";
import type { FeedItem } from "@/lib/feed";
import { answer } from "@/lib/post";
import { isWatched, useWatchlist } from "@/lib/watchlist";

const norm = (s: string) => s.toLocaleLowerCase().trim();

export function Affected({
  item,
  services,
}: {
  item: FeedItem;
  /** The signed-in reader's services, as names and catalog keys; null when signed out. */
  services: string[] | null;
}) {
  const a = answer(item);
  const watched = useWatchlist();
  const victims = item.victims ?? [];
  // Whom the reader might use: the organisations hit, else the product and its maker.
  const subjects = victims.length
    ? victims.map((v) => ({ name: v.name, key: v.key ?? null }))
    : [item.products?.[0], item.vendors?.[0], item.organization]
        .filter((n): n is string => Boolean(n))
        .filter((n, i, all) => all.findIndex((m) => norm(m) === norm(n)) === i)
        .map((name) => ({ name, key: norm(name) === norm(item.organization ?? "") ? (item.organizationKey ?? null) : null }));
  const mine = new Set((services ?? []).map(norm));
  const inServices = (s: { name: string; key: string | null }) => mine.has(norm(s.name)) || Boolean(s.key && mine.has(norm(s.key)));
  const subject = subjects[0];
  const yours = subjects.find(services ? inServices : (s) => isWatched(watched, s.name));

  return (
    <div className="flex flex-col gap-4">
      {victims.length ? (
        <ul className="flex flex-col gap-3" aria-label="Organisations hit">
          {victims.map((v) => (
            <li key={v.name} className="text-[1.0625rem] leading-[1.625rem] text-ink">
              <LogoChip item={item} name={v.name} logoKey={v.key} />
              {a.sure?.claimed && <span className="text-ink-2">, named by the attackers</span>}
              <span className="mt-0.5 block text-[0.9375rem] leading-[1.375rem] text-ink-2" data-slot="evidence">
                {/* a quote only when it says something (round 3: "1Password Breach" said nothing) */}
                {v.field
                  ? `From ${v.publisher ?? "a source"}'s ${v.field} field: “${v.evidence}”`
                  : v.evidence.trim().split(/\s+/).length >= 6
                    ? `${v.publisher ?? "A source"}: “${v.evidence}”`
                    : `Named by ${v.publisher ?? "a source"}`}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[1.0625rem] leading-[1.625rem] text-ink-2">
          No source says an organisation was hit.
          {a.involves && (
            <>
              {" "}The reports concern <LogoChip item={item} name={item.products?.[0] ?? a.involves} />
              {item.vendors?.find((v) => v !== item.products?.[0]) && `, made by ${item.vendors.find((v) => v !== item.products?.[0])}`}.
            </>
          )}
        </p>
      )}

      {subject && (
        <p className="text-[0.9375rem] leading-[1.375rem] text-ink-2" data-slot="yours" data-yours={yours ? "yes" : "no"}>
          {services ? (
            yours ? (
              <>
                <span className="font-bold text-ink">{yours.name}</span> is in your services.{" "}
                <Link href="/my-services" className="text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
                  My services
                </Link>
              </>
            ) : (
              <>
                {subject.name} is not in your services.{" "}
                <Link href="/my-services" className="text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
                  Add it in My services
                </Link>
              </>
            )
          ) : yours ? (
            <>This browser watches <span className="font-bold text-ink">{yours.name}</span>.</>
          ) : (
            <>
              {subject.name} is not on this browser&rsquo;s watch list.{" "}
              <Link href="/sign-in" className="text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
                Sign in
              </Link>{" "}
              to check incidents against your services.
            </>
          )}
          {a.todo?.kind === "source" && ` If you use ${subject.name}, see what a source advises under What to do.`}
        </p>
      )}

      {item.organization && (
        <Link
          href={`/everything?company=${encodeURIComponent(item.organization)}`}
          className="self-start text-[0.9375rem] leading-[1.375rem] text-ink-2 underline decoration-rule underline-offset-4 hover:decoration-ink"
        >
          Everything about {item.organization}
        </Link>
      )}
    </div>
  );
}
