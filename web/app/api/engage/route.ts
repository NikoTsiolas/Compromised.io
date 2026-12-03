// What a signed-in reader does on an incident page (v1 layouts, #29): react, and tick or untick a
// step. The page calls this with fetch and gets JSON back; the browser never talks to the API.
// Same guards as the account actions: the request must come from this site's own pages and carry
// the request-forgery token the page was given, which the API checks against the session.
import type { NextRequest } from "next/server";

import { accountApi, SESSION_COOKIE } from "@/lib/account";
import { REACTION_KINDS, type ReactionKind } from "@/lib/api";
import { readerAddress } from "@/lib/reader";

const NO_STORE = { "Cache-Control": "no-store" };
// A playbook's step ids are short kebab-case words; nothing else reaches a URL.
const STEP_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

type Body = { action?: unknown; event?: unknown; kind?: unknown; step?: unknown; csrf?: unknown };

export async function POST(request: NextRequest) {
  if (!fromThisSite(request)) return Response.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  const session = request.cookies.get(SESSION_COOKIE)?.value ?? null;
  if (!session) return Response.json({ error: "Sign in first" }, { status: 401, headers: NO_STORE });
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400, headers: NO_STORE });
  }
  const event = typeof body.event === "number" && Number.isSafeInteger(body.event) && body.event > 0 ? body.event : null;
  const csrf = typeof body.csrf === "string" ? body.csrf : null;
  if (event === null || csrf === null) return Response.json({ error: "Bad request" }, { status: 400, headers: NO_STORE });

  let path: string;
  let method: "PUT" | "DELETE";
  switch (body.action) {
    case "react":
    case "unreact": {
      if (!REACTION_KINDS.includes(body.kind as ReactionKind)) return bad();
      path = `/v1/events/${event}/reactions/${body.kind as ReactionKind}`;
      method = body.action === "react" ? "PUT" : "DELETE";
      break;
    }
    case "tick":
    case "untick": {
      if (typeof body.step !== "string" || !STEP_ID.test(body.step)) return bad();
      path = `/v1/events/${event}/steps/${body.step}`;
      method = body.action === "tick" ? "PUT" : "DELETE";
      break;
    }
    default:
      return bad();
  }
  const answer = await accountApi(path, { method, session, csrf, reader: readerAddress(request) });
  const headers: Record<string, string> = { ...NO_STORE };
  if (answer.retryAfter) headers["Retry-After"] = answer.retryAfter;
  return Response.json(answer.body ?? {}, { status: answer.status, headers });
}

function bad() {
  return Response.json({ error: "Bad request" }, { status: 400, headers: NO_STORE });
}

function fromThisSite(request: NextRequest): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site !== null) return site === "same-origin";
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin === null || origin === "null" || host === null) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
