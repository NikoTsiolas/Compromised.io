// A reader's report of a problem with an incident (#23), from the incident page's actions menu.
// The body names the event, a reason and an optional short note; it is passed on to the API
// through this server (so the API's per-reader limit applies) and nothing about the reader is
// kept. The answer is never cached.
import { RateLimited, REPORT_REASONS, sendReport, type ReportReason } from "@/lib/api";
import { readerAddress } from "@/lib/reader";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 2 * 1024;

export async function POST(request: Request) {
  const raw = await request.text();
  let body: { event_id?: unknown; reason?: unknown; note?: unknown } | null = null;
  try {
    body = raw.length <= MAX_BODY_BYTES ? JSON.parse(raw) : null;
  } catch {
    body = null;
  }
  const id = Number(body?.event_id);
  const reason = body?.reason;
  const note = typeof body?.note === "string" ? body.note.slice(0, 500) : undefined;
  if (!Number.isSafeInteger(id) || id <= 0 || typeof reason !== "string" || !(reason in REPORT_REASONS)) {
    return Response.json({ error: "Choose a reason." }, { status: 422, headers: NO_STORE });
  }
  try {
    const outcome = await sendReport({ event_id: id, reason: reason as ReportReason, note }, readerAddress(request));
    if (outcome === "stored") return Response.json({ stored: true }, { status: 201, headers: NO_STORE });
    if (outcome === "unknown") return Response.json({ error: "No such incident." }, { status: 404, headers: NO_STORE });
    return Response.json({ error: "Choose a reason." }, { status: 422, headers: NO_STORE });
  } catch (error) {
    if (error instanceof RateLimited) {
      return Response.json(
        { error: "Too many reports. Please wait a moment and try again." },
        { status: 429, headers: { ...NO_STORE, "Retry-After": error.retryAfter ?? "60" } },
      );
    }
    return Response.json({ error: "Reports are unavailable right now." }, { status: 502, headers: NO_STORE });
  }
}
