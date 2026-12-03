// An incident's date in a list. A CISA listing's date is the UTC day CISA listed the flaw (the
// API sends midnight UTC, and plain_summary names that day), so it is shown as that UTC day; a
// reader's own time zone would move it back a day west of Greenwich. Everything else is the
// reader's local time.
import { LocalTime } from "@/components/feed/local-time";
import { utcDay } from "@/lib/time";

export function ItemDate({
  iso,
  listed,
  style = "short",
  now,
  className,
}: {
  iso: string;
  listed: boolean;
  style?: "short" | "day";
  now?: Date;
  className?: string;
}) {
  if (!listed) return <LocalTime iso={iso} style={style} now={now} className={className} />;
  return (
    <time dateTime={iso} className={className}>
      Listed {utcDay(iso, style === "day")}
    </time>
  );
}
