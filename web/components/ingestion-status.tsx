// Ingestion status (header) and source health (the Source status widget), from GET /v1/status.
// Styling hooks: data-status on the indicator, data-state on each source.
import { LocalTime } from "@/components/feed/local-time";
import {
  getStatus,
  type IngestionState,
  type IngestionStatus,
} from "@/lib/api";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<IngestionState, string> = {
  starting: "Starting",
  live: "Live",
  degraded: "Some sources delayed",
  down: "Updates paused",
};

async function loadStatus(): Promise<IngestionStatus | null> {
  try {
    return await getStatus();
  } catch {
    return null;
  }
}

/** Live status indicator for the site footer (it left the header in #18). */
export async function IngestionIndicator() {
  const current = await loadStatus();
  return <IngestionBadge status={current?.status ?? null} lastSuccessAt={current?.last_success_at ?? null} />;
}

export function IngestionBadge({
  status,
  lastSuccessAt,
  now,
}: {
  status: IngestionState | null;
  lastSuccessAt: string | null;
  now?: Date;
}) {
  const live = status === "live";
  return (
    <p
      role="status"
      data-status={status ?? "unknown"}
      className="flex items-center gap-2 text-xs leading-4 text-ink-3"
    >
      <span
        className={cn(
          // Words in the sans; monospace is for the time only (#18).
          live ? "font-medium text-red-ink" : "text-ink-2",
        )}
      >
        {status ? STATUS_LABEL[status] : "Status unavailable"}
      </span>
      {lastSuccessAt && (
        <span>
          Sources checked <LocalTime iso={lastSuccessAt} style="short" now={now} className="font-mono" />
        </span>
      )}
    </p>
  );
}

/** Each source with its last successful check. */
export async function SourceStatus() {
  const current = await loadStatus();
  if (!current) {
    return (
      <p className="text-[13px] leading-[18px] text-ink-3">
        Source status could not be loaded.
      </p>
    );
  }
  return <SourceList status={current} />;
}

export function SourceList({ status, now }: { status: IngestionStatus; now?: Date }) {
  return (
    <ul aria-label="Sources" className="flex flex-col gap-1.5">
      {status.sources.map((source) => (
        // Each source's state in words, not a coloured square (#18): "Checked 18:22", "Late,
        // last checked 18:22", "Failing" or "Not checked yet"; times in monospace.
        <li
          key={source.id}
          data-state={source.state}
          className="flex items-baseline justify-between gap-x-3 text-[13px] leading-[18px]"
        >
          <span className="min-w-0 truncate text-ink">{source.name}</span>
          <span className="flex-none text-ink-3">
            {source.state === "failing" && !source.last_success_at ? (
              <span className="text-red-ink">Failing</span>
            ) : source.state === "pending" || !source.last_success_at ? (
              "Not checked yet"
            ) : (
              <>
                {/* Say what the time is (the last good check) and, when late, that it is late,
                    so "Delayed" never sits beside a time that looks current (#18 review). */}
                {source.state === "failing" && <span className="text-red-ink">Failing, </span>}
                {source.state === "stale" ? "Late, last checked " : source.state === "failing" ? "last worked " : "Checked "}
                <LocalTime
                  iso={source.last_success_at}
                  style="short"
                  now={now}
                  className="font-mono text-xs"
                />
              </>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
