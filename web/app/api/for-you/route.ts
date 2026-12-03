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
  try {
    names = raw.length <= MAX_BODY_BYTES ? (JSON.parse(raw) as { services?: unknown }).services : null;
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
  const lead = pickLead(items);
  return Response.json({ items, lead: lead ? await leadSteps(lead.id, null) : null }, { headers: NO_STORE });
}
