"use client";
// The strip under Home's top bar, where the Quartz web home has its ticker (Figma concept A, picked
// by the owner 2026-12-03): the reader's services in one row, each with its real logo, its name,
// a small mark and one word ("Act now", "Worth checking", "Not enough known yet", "Nothing new").
// It scrolls sideways by hand and never moves by itself. On a first visit it invites picking:
// "Tap what you use", then everyday services with "+ Add". A service just added settles into
// place. The word is about customers of that service in general, never about the reader.
import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import type { BoardRow } from "@/components/experience/instruments";
import { VerdictMark } from "@/components/experience/tile";
import { CompanyAvatar } from "@/components/feed/company-avatar";
import type { PickerName } from "@/components/services/picker";
import { VERDICT } from "@/lib/incident";

/** A service's logo on a 20px neutral square with 5px corners; with no logo, or one that fails
 * to load, the same square empty, so every service in the strip has the same shape. */
function Mark({ logo, name }: { logo: BoardRow["logo"]; name: string }) {
  return (
    <span aria-hidden className="grid size-5 flex-none place-items-center overflow-hidden rounded-[5px] bg-(--qz-pic)">
      {logo && <CompanyAvatar noLetter organization={name} logo={logo} size="sm" className="size-5 rounded-[5px]" />}
    </span>
  );
}

const WORD = (level: BoardRow["level"]) => (level && level !== "no_action" ? VERDICT[level].label : "Nothing new");

export function ServicesStrip({
  board,
  catalog,
  first,
  has,
  toggle,
  onOpen,
}: {
  board: BoardRow[];
  catalog: PickerName[];
  first: boolean;
  has: (name: string) => boolean;
  toggle: (entry: { name: string; key?: string | null }) => void;
  onOpen: () => void;
}) {
  // a name added here settles into place; the ones already chosen do not move
  const [added, setAdded] = useState<string[]>([]);
  const offered = catalog.filter((c) => c.logo && !has(c.name)).slice(0, 12);
  const item = "flex flex-none items-center gap-2 whitespace-nowrap [&_[data-avatar]]:rounded-[5px]";
  return (
    <section aria-label={first ? "Tap what you use" : "Your services"} className="border-b border-(--qz-rule)" data-slot="strip" data-mode={first ? "picker" : "board"}>
      <ul className="qz-strip flex h-[42px] items-center gap-[34px] overflow-x-auto px-4 text-[13.5px] leading-5 lg:px-[41px]">
        {first ? (
          <li className={`${item} font-semibold text-(--qz-ink)`}>Tap what you use</li>
        ) : (
          board.map((row) => (
            <li key={row.name} className={`${item} ${added.includes(row.name) ? "qz-settle" : ""}`} data-slot="strip-service" data-level={row.level ?? "none"}>
              <Mark logo={row.logo} name={row.name} />
              {row.href ? (
                <Link href={row.href} className="font-semibold text-(--qz-ink) hover:underline">
                  {row.name}
                </Link>
              ) : (
                <span className="font-semibold text-(--qz-ink)">{row.name}</span>
              )}
              <VerdictMark level={row.level === "no_action" ? null : row.level} />
              <span className="text-(--qz-meta)">{WORD(row.level)}</span>
            </li>
          ))
        )}
        {(first ? offered.slice(0, 10) : []).map((c) => (
          <li key={c.key} className={item}>
            <Mark logo={c.logo} name={c.name} />
            <span className="font-semibold text-(--qz-ink)">{c.name}</span>
            <button type="button" onClick={() => {
                setAdded((list) => [...list, c.name]);
                toggle({ name: c.name, key: c.catalogKey });
              }} aria-label={`Add ${c.name}`} className="tap inline-flex items-center gap-0.5 text-(--qz-add) hover:text-(--qz-ink)" data-slot="strip-add">
              <Plus aria-hidden className="size-3.5" strokeWidth={2} />
              Add
            </button>
          </li>
        ))}
        <li className="flex-none pr-4">
          <button type="button" onClick={onOpen} className="tap text-(--qz-meta) underline underline-offset-4 hover:text-(--qz-ink)" data-slot="strip-more">
            {first ? "Search for more" : "Change"}
          </button>
        </li>
      </ul>
    </section>
  );
}
