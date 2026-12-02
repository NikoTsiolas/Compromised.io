"use client";

// The incident page's tabs (#23, the owner, 2026-12-02: "have it as tab or something … be more
// professional"). Underline tabs, as he asked earlier, after the tabbed detail pages of serious
// products (incident.io's incident, Stripe's payment, Linear's issue): the record under one
// header, a click apart instead of a long scroll.
//
// Real tabs: a tablist with roving focus (arrow keys, Home and End move and select), each tab a
// link to `?tab=<id>` so a shared address opens on its tab and a reader without script still
// switches (the server renders that tab selected). Every panel is in the HTML; only the selected
// one is shown. Selecting a tab replaces the address rather than adding history.
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export type IncidentTab = { id: string; label: string; count?: number; panel: ReactNode };

export function IncidentTabs({ tabs, initial, label }: { tabs: IncidentTab[]; initial: string; label: string }) {
  const [selected, setSelected] = useState(tabs.some((t) => t.id === initial) ? initial : tabs[0].id);
  const refs = useRef<(HTMLAnchorElement | null)[]>([]);

  const href = (id: string) => (id === tabs[0].id ? "?" : `?tab=${id}`);
  const select = (id: string) => {
    setSelected(id);
    const url = new URL(window.location.href);
    if (id === tabs[0].id) url.searchParams.delete("tab");
    else url.searchParams.set("tab", id);
    window.history.replaceState(window.history.state, "", url);
  };
  const onKey = (event: KeyboardEvent, index: number) => {
    const last = tabs.length - 1;
    const to =
      event.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (to === null) return;
    event.preventDefault();
    select(tabs[to].id);
    refs.current[to]?.focus();
  };

  return (
    <div data-slot="tabs">
      {/* a strip that scrolls sideways on a narrow screen rather than wrapping */}
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        <div role="tablist" aria-label={label} className="flex min-w-max gap-7 border-b border-rule">
          {tabs.map((tab, i) => {
            const on = tab.id === selected;
            return (
              <a
                key={tab.id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                role="tab"
                id={`tab-${tab.id}`}
                href={href(tab.id)}
                aria-selected={on}
                aria-controls={`tab-${tab.id}-panel`}
                tabIndex={on ? 0 : -1}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  select(tab.id);
                }}
                onKeyDown={(event) => onKey(event, i)}
                className={cn(
                  "-mb-px inline-flex h-11 items-center gap-1.5 border-b-2 text-[15px] leading-5 whitespace-nowrap outline-none",
                  "focus-visible:rounded-[4px] focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2",
                  on ? "border-ink font-bold text-ink" : "border-transparent text-ink-3 hover:text-ink",
                )}
              >
                {tab.label}
                {tab.count !== undefined && " "}
                {tab.count !== undefined && (
                  <span className={cn("text-[13px] tabular", on ? "text-ink-2" : "text-ink-3")}>
                    {tab.count}
                  </span>
                )}
              </a>
            );
          })}
        </div>
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`tab-${tab.id}-panel`}
          aria-labelledby={`tab-${tab.id}`}
          tabIndex={0}
          hidden={tab.id !== selected}
          className="pt-8 outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-4"
          data-panel={tab.id}
        >
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
