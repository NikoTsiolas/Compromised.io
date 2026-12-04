// One incident's general steps for Home's step sheet and Continue row (the Home prototype,
// 2026-12-03): the incident as a post, its steps (title, rough time, why, how many people ticked
// each), and, signed in, which the reader ticked. Reads the public incident and, with a session,
// the reader's own ticks; stores nothing.
import type { NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/lib/account";
import { getEvent } from "@/lib/api";
import { toFeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";
import { leadSteps } from "@/lib/your-home";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return Response.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
  const session = request.cookies.get(SESSION_COOKIE)?.value ?? null;
  const [event, steps] = await Promise.all([getEvent(id).catch(() => null), leadSteps(id, session).catch(() => null)]);
  if (!event) return Response.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
  return Response.json({ item: withLogo(toFeedItem(event)), steps }, { headers: NO_STORE });
}
