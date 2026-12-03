"use client";

// The lookup's names field (#12): several company or product names as chips, with suggestions
// from the catalog. The parts are shadcn's Base UI Combobox (chips, input, popup, items), which
// carries the keyboard and screen-reader behaviour. The motion is the Bencho "Tag input" block's
// (tag-input, Bencho Pro licence, see README.md): a chip lands with an overshoot; typing a name
// that is already there shakes that chip instead of adding it twice; a full field shakes; one
// Backspace on an empty field marks the last chip and a second removes it. Changed: free text is
// allowed (a name the catalog does not know is still looked up), the block's framer springs are
// CSS curves, colours and corners are our tokens.
//
// Suggestions are filtered here, in the browser, from a list fetched once: no keystroke is sent.
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
import { X } from "lucide-react";
import { useRef, useState } from "react";

import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from "@/components/ui/combobox";
import type { Suggestion } from "@/lib/lookup";
import { cn } from "@/lib/utils";

import "./name-chips.css";

const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;
const tidy = (raw: string) => raw.replace(/,+$/, "").split(/\s+/).join(" ").trim();

export function NameChips({
  id,
  names,
  onNamesChange,
  suggestions,
  max,
  maxLength,
  describedBy,
}: {
  id: string;
  names: string[];
  onNamesChange: (names: string[]) => void;
  suggestions: Suggestion[];
  max: number;
  maxLength: number;
  describedBy?: string;
}) {
  const anchor = useComboboxAnchor();
  const [text, setText] = useState("");
  const [armed, setArmed] = useState(false);
  const [shook, setShook] = useState<{ name: string; n: number } | null>(null);
  const [full, setFull] = useState(0);
  const highlighted = useRef<string | undefined>(undefined);
  const byName = new Map(suggestions.map((s) => [s.name, s]));

  const add = (raw: string) => {
    const typed = tidy(raw);
    if (!typed) return;
    // Typed exactly as the catalog spells it, case aside: take the catalog's spelling.
    const name = suggestions.find((s) => same(s.name, typed))?.name ?? typed;
    const already = names.find((n) => same(n, name));
    setText("");
    if (already) {
      setShook((s) => ({ name: already, n: (s?.n ?? 0) + 1 }));
      return;
    }
    if (names.length >= max) {
      setFull((n) => n + 1);
      return;
    }
    onNamesChange([...names, name]);
    setArmed(false);
  };

  return (
    <Combobox
      multiple
      items={suggestions.map((s) => s.name)}
      value={names}
      onValueChange={(next: string[]) => {
        // A suggestion picked (or a chip removed by the primitive): keep one of each name.
        const kept: string[] = [];
        for (const n of next) if (!kept.some((k) => same(k, n))) kept.push(n);
        if (kept.length > max) {
          setFull((n) => n + 1);
          return;
        }
        onNamesChange(kept);
        setText("");
        setArmed(false);
      }}
      inputValue={text}
      onInputValueChange={(value) => {
        if (value.includes(",")) {
          add(value);
          return;
        }
        setText(value.slice(0, maxLength));
      }}
      onItemHighlighted={(item) => {
        highlighted.current = item as string | undefined;
      }}
      filter={(item: string, query) => {
        const q = query.trim().toLocaleLowerCase();
        if (!q) return false;
        const s = byName.get(item);
        return [item, ...(s?.aliases ?? [])].some((n) => n.toLocaleLowerCase().includes(q));
      }}
      limit={6}
      openOnInputClick={false}
      autoHighlight={false}
    >
      <ComboboxChips
        ref={anchor}
        key={full}
        data-full={full > 0 || undefined}
        className="nmc-field min-h-11 gap-1.5 rounded-[2px] border-rule bg-raised px-1.5 py-1.5 text-[0.9375rem] focus-within:border-ink focus-within:ring-0 dark:bg-raised has-data-[slot=combobox-chip]:px-1.5"
      >
        {names.map((name, i) => (
          <ComboboxChip
            key={`${name}-${shook && same(shook.name, name) ? shook.n : 0}`}
            showRemove={false}
            data-armed={(armed && i === names.length - 1) || undefined}
            data-shake={shook && same(shook.name, name) ? shook.n : undefined}
            className="nmc-chip h-8 gap-0.5 rounded-[2px] bg-surface pr-0.5 pl-2.5 text-[0.875rem] font-medium text-ink"
          >
            {name}
            <ComboboxPrimitive.ChipRemove
              aria-label={`Remove ${name}`}
              className="grid size-7 cursor-pointer place-items-center rounded-full text-ink-3 hover:bg-raised hover:text-ink"
            >
              <X aria-hidden className="size-3.5" strokeWidth={2} />
            </ComboboxPrimitive.ChipRemove>
          </ComboboxChip>
        ))}
        <ComboboxChipsInput
          id={id}
          aria-describedby={describedBy}
          placeholder={
            names.length >= max
              ? `Up to ${max} names`
              : names.length
                ? "Add another"
                : "For example: Gmail, Windows, your bank"
          }
          maxLength={maxLength}
          enterKeyHint="enter"
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          className="h-8 min-w-32 bg-transparent px-1.5 text-[0.9375rem] text-ink placeholder:text-ink-3"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !highlighted.current) {
              // Free text: a name the suggestions do not hold is looked up too.
              if (text.trim()) {
                e.preventDefault();
                add(text);
              }
              return;
            }
            if (e.key === "Escape" && !e.currentTarget.getAttribute("aria-expanded")?.includes("true")) {
              // Base UI clears every chip on Escape when the popup is shut; only clear the text.
              e.preventBaseUIHandler();
              setText("");
              return;
            }
            if (e.key === "Backspace" && !text && names.length) {
              // The block's arming replaces Base UI's remove-on-first-Backspace.
              e.preventBaseUIHandler();
              e.preventDefault();
              if (armed) onNamesChange(names.slice(0, -1));
              setArmed(!armed);
              return;
            }
            if (armed) setArmed(false);
          }}
          onBlur={() => setArmed(false)}
        />
      </ComboboxChips>
      <ComboboxContent
        anchor={anchor}
        className="rounded-[2px] bg-raised shadow-[0_8px_24px_-12px_color-mix(in_srgb,var(--c-ink)_35%,transparent)] ring-rule"
      >
        <ComboboxList>
          {(item: string) => {
            const alias = aliasMatching(byName.get(item), text);
            return (
              <ComboboxItem
                key={item}
                value={item}
                className={cn("min-h-10 rounded-[2px] px-2.5 text-[0.9375rem] text-ink data-highlighted:bg-surface")}
              >
                <span>{item}</span>
                {alias && <span className="text-[0.8125rem] text-ink-3">· also “{alias}”</span>}
              </ComboboxItem>
            );
          }}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

/** The alias the query matched, when it was not the entry's own name. */
function aliasMatching(s: Suggestion | undefined, query: string): string | null {
  const q = query.trim().toLocaleLowerCase();
  if (!s || !q || s.name.toLocaleLowerCase().includes(q)) return null;
  return s.aliases.find((a) => a.toLocaleLowerCase().includes(q)) ?? null;
}
