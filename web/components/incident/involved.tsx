// What was involved (v1 layouts, #29): the data the sources say was taken or exposed, as neutral
// tiles with an icon and a plain label (D2's tiles, without the mock's coloured fills), each
// naming the outlet whose words say so. Then who is affected, when a source says. With nothing
// stated, one plain line says so: the page never guesses what was taken.
import { CircleHelp } from "lucide-react";

import type { Impact } from "@/lib/api";
import { DATA_TYPE_ICON, DATA_TYPE_LEVEL } from "@/lib/incident";

export function Involved({ impact }: { impact: Impact }) {
  const audience = impact.audience.value !== "unknown" ? impact.audience : null;
  const noCustomerData = impact.customer_data.value === "no" ? impact.customer_data : null;
  return (
    <div className="flex flex-col gap-5" data-slot="involved">
      {impact.data_types.length > 0 ? (
        <ul aria-label="Data involved" className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(176px,1fr))]">
          {impact.data_types.map((d) => {
            const Icon = DATA_TYPE_ICON[d.id] ?? CircleHelp;
            return (
              <li key={d.id} className="flex min-w-0 flex-col gap-3 rounded-[12px] border border-rule bg-raised p-4" data-type={d.id}>
                <span
                  aria-hidden
                  className="part-mark grid size-9 place-items-center rounded-[10px] text-background"
                  data-tone={DATA_TYPE_LEVEL[d.id] === "none" ? "ink" : "verdict"}
                  data-level={DATA_TYPE_LEVEL[d.id] === "none" ? undefined : DATA_TYPE_LEVEL[d.id]}
                >
                  <Icon className="size-5" strokeWidth={2} />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-[0.9375rem] leading-[1.3125rem] font-medium text-ink">{d.label}</span>
                  {d.publisher && (
                    <span className="text-[0.8125rem] leading-[1.125rem] text-ink-3" title={d.evidence ?? undefined}>
                      Says {d.publisher}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-[1rem] leading-[1.5625rem] text-ink-2" data-slot="involved-unknown">
          {noCustomerData
            ? `No customer data, the company says${noCustomerData.publisher ? ` (via ${noCustomerData.publisher})` : ""}.`
            : "The sources have not said what data was involved yet."}
        </p>
      )}
      {audience && (
        <p className="text-[0.9375rem] leading-[1.4375rem] text-ink-2" data-slot="audience">
          <span className="font-medium text-ink">Who it concerns: </span>
          {audience.label}
          {audience.publisher && <span className="text-ink-3">, says {audience.publisher}</span>}
        </p>
      )}
    </div>
  );
}

/** What was involved when no kind of data is named: one quiet line (and who it concerns, when a
 * source says), folded into What happened rather than a heading over a blank. */
export function InvolvedLine({ impact }: { impact: Impact }) {
  const audience = impact.audience.value !== "unknown" ? impact.audience : null;
  const none = impact.customer_data.value === "no" ? impact.customer_data : null;
  return (
    <p className="mt-4 text-[0.9375rem] leading-[1.4375rem] text-ink-3" data-slot="involved-line">
      {none
        ? `No customer data, the company says${none.publisher ? ` (via ${none.publisher})` : ""}.`
        : "What data was involved: not stated yet."}
      {audience && (
        <>
          {" "}
          It concerns {audience.label.toLowerCase()}
          {audience.publisher ? `, says ${audience.publisher}` : ""}.
        </>
      )}
    </p>
  );
}
