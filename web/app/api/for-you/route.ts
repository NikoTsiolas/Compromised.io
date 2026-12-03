// For you, signed out (v1 layouts, #29): the incidents touching the services this browser keeps,
// from POST /v1/feed/for-services. The browser sends its list here and never to the API; nothing
// is stored or logged on either side (docs/api-incident-substance.md, section 7).
import { accountApi } from "@/lib/account";
import type { EventPage } from "@/lib/api";
import { toFeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";
import { readerAddress } from "@/lib/reader";
import { leadSteps, pickLead } from "@/lib/your-home";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 8 * 1024;
const MAX_SERVICES = 50;
const MAX_NAME = 100;

export async function POST(request: Request) {
  const raw = await request.text();
  let names: unknown;
  // The incidents whose steps this browser has ticked, by id, with the ticked step ids: used only
  // to choose which incident Home leads with, never sent on or kept.
  let started: Record<string, string[]> = {};
  try {
    const body = raw.length <= MAX_BODY_BYTES ? (JSON.parse(raw) as { services?: unknown; started?: unknown }) : null;
    names = body?.services ?? null;
    if (body?.started && typeof body.started === "object" && !Array.isArray(body.started)) {
      started = Object.fromEntries(
        Object.entries(body.started as Record<string, unknown>)
          .filter(([id, done]) => /^\d{1,12}$/.test(id) && Array.isArray(done) && done.every((d) => typeof d === "string"))
          .slice(0, MAX_SERVICES),
      ) as Record<string, string[]>;
    }
  } catch {
    names = null;
  }
  if (
    !Array.isArray(names) ||
    names.length < 1 ||
    names.length > MAX_SERVICES ||
    !names.every((n) => typeof n === "string" && n.trim() && n.length <= MAX_NAME)
  ) {
    return Response.json({ error: `Send 1 to ${MAX_SERVICES} names.` }, { status: 422, headers: NO_STORE });
  }
  const answer = await accountApi("/v1/feed/for-services", {
    method: "POST",
    body: { services: (names as string[]).map((name) => ({ name })), limit: 30 },
    reader: readerAddress(request),
  }).catch(() => null);
  if (answer?.status !== 200) {
    const status = answer?.status === 429 ? 429 : 502;
    return Response.json({ error: "For you is unavailable" }, { status, headers: NO_STORE });
  }
  const items = (answer.body as EventPage).events.map(toFeedItem).map(withLogo);
  // A started incident leads unless every one of its steps is ticked here.
  let lead = pickLead(items, new Set(Object.keys(started)));
  let steps = lead ? await leadSteps(lead.id, null) : null;
  if (lead && steps && started[lead.id] && steps.steps.every((s) => started[lead!.id].includes(s.id))) {
    const rest = new Set(Object.keys(started).filter((id) => id !== lead!.id));
    lead = pickLead(items.filter((i) => i.id !== lead!.id), rest);
    steps = lead ? await leadSteps(lead.id, null) : null;
  }
  return Response.json({ items, lead: steps }, { headers: NO_STORE });
}
