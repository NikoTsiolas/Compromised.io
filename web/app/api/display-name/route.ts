// The name a share link can carry, set from the share sheet (round 3): JSON in and out, the same
// guards as the account actions (this site's own pages, the session, the forgery token).
import type { NextRequest } from "next/server";

import { accountApi, SESSION_COOKIE } from "@/lib/account";
import { fromThisSite } from "@/lib/origin";
import { readerAddress } from "@/lib/reader";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  if (!fromThisSite(request)) return Response.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  const session = request.cookies.get(SESSION_COOKIE)?.value ?? null;
  if (!session) return Response.json({ error: "Sign in first" }, { status: 401, headers: NO_STORE });
  let body: { display_name?: unknown; csrf?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400, headers: NO_STORE });
  }
  const name = typeof body.display_name === "string" ? body.display_name.trim() : "";
  const answer = await accountApi("/v1/account/display-name", {
    method: "PUT",
    body: { display_name: name || null },
    session,
    csrf: typeof body.csrf === "string" ? body.csrf : null,
    reader: readerAddress(request),
  });
  return Response.json(answer.body ?? {}, { status: answer.status, headers: NO_STORE });
}
