// Ingestion status (header) and source health (the Source status widget), from GET /v1/status.
// Styling hooks: data-status on the indicator, data-state on each source.
import { LocalTime } from "@/components/feed/local-time";
import {
  getStatus,
  type IngestionState,
  type IngestionStatus,
} from "@/lib/api";
import { SourceList } from "@/components/source-list";
import { cn } from "@/lib/utils";

export { SourceList };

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
      <p className="text-[0.8125rem] leading-[1.125rem] text-ink-3">
        Source status could not be loaded.
      </p>
    );
  }
  return <SourceList status={current} />;
}
