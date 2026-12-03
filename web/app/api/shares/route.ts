// A share link for one incident (v1 layouts, #29; contract section 11): signed in, the reader
// chooses whether the link says it is from them (their display name, the default) or from no one.
// Signed out there is nothing to call: the plain incident link is the share.
import type { NextRequest } from "next/server";

import { accountApi, SESSION_COOKIE } from "@/lib/account";
import { fromThisSite } from "@/lib/origin";
import { readerAddress } from "@/lib/reader";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  if (!fromThisSite(request)) return Response.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  const session = request.cookies.get(SESSION_COOKIE)?.value ?? null;
  if (!session) return Response.json({ error: "Sign in first" }, { status: 401, headers: NO_STORE });
  let body: { event?: unknown; anonymous?: unknown; csrf?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400, headers: NO_STORE });
  }
  const event = typeof body.event === "number" && Number.isSafeInteger(body.event) && body.event > 0 ? body.event : null;
  if (event === null || typeof body.csrf !== "string") return Response.json({ error: "Bad request" }, { status: 400, headers: NO_STORE });
  const answer = await accountApi("/v1/shares", {
    method: "POST",
    body: { event_id: event, anonymous: body.anonymous === true },
    session,
    csrf: body.csrf,
    reader: readerAddress(request),
  });
  return Response.json(answer.body ?? {}, { status: answer.status, headers: NO_STORE });
}
