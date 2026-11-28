// The lookup page's request (#12): the reader's names arrive in this POST body and are passed
// on in the API's POST body. They are never put in a URL, logged or stored, and the answer is
// marked no-store so no browser or shared cache keeps it.
import { lookUpNames, RateLimited, RefusedLookup } from "@/lib/api";
import { toFeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";
import { MAX_NAME_LENGTH, MAX_NAMES, type LookupResult } from "@/lib/lookup";
import { readerAddress } from "@/lib/reader";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 8 * 1024;

export async function POST(request: Request) {
  const raw = await request.text();
  let names: unknown;
  try {
    names = raw.length <= MAX_BODY_BYTES ? (JSON.parse(raw) as { names?: unknown }).names : null;
  } catch {
    names = null;
  }
  if (
    !Array.isArray(names) ||
    names.length < 1 ||
    names.length > MAX_NAMES ||
    !names.every((n) => typeof n === "string" && n.trim() && n.length <= MAX_NAME_LENGTH)
  ) {
    return refused();
  }

  try {
    const answer = await lookUpNames(names as string[], readerAddress(request));
    const result: LookupResult = {
      windowDays: answer.window_days,
      groups: answer.results.map((r) => ({
        name: r.name,
        matched: r.match?.name ?? null,
        items: r.events.map(toFeedItem).map(withLogo),
      })),
    };
    return Response.json(result, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof RefusedLookup) return refused();
    if (error instanceof RateLimited) return tooMany(error.retryAfter);
    return Response.json({ error: "Lookup is unavailable" }, { status: 502, headers: NO_STORE });
  }
}

function refused() {
  return Response.json(
    { error: `Send 1 to ${MAX_NAMES} names, each at most ${MAX_NAME_LENGTH} characters.` },
    { status: 422, headers: NO_STORE },
  );
}

function tooMany(retryAfter: string | null) {
  return Response.json(
    { error: "Too many lookups. Please wait a moment and try again." },
    { status: 429, headers: { ...NO_STORE, "Retry-After": retryAfter ?? "60" } },
  );
}
