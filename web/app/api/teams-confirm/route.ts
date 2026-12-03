// Confirming a team's weekly email (docs/api-email-and-teams.md, "Joining a team"): the page reads
// the token from the link's fragment and posts it here on the reader's press. A signed-in reader's
// request carries their session and forgery token, so they can also join as a member.
import type { NextRequest } from "next/server";

import { accountApi, SESSION_COOKIE } from "@/lib/account";
import { fromThisSite } from "@/lib/origin";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  if (!fromThisSite(request)) return Response.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  let body: { token?: unknown; csrf?: unknown };
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  if (typeof body.token !== "string" || !/^[A-Za-z0-9._~-]{10,512}$/.test(body.token))
    return Response.json({ detail: "This link is not valid." }, { status: 400, headers: NO_STORE });
  const session = request.cookies.get(SESSION_COOKIE)?.value ?? null;
  const csrf = typeof body.csrf === "string" ? body.csrf : null;
  const answer = await accountApi("/v1/teams/invitations/confirm", {
    method: "POST",
    body: { token: body.token },
    session: session && csrf ? session : null,
    csrf: session && csrf ? csrf : null,
  });
  return Response.json(answer.body ?? {}, { status: answer.status, headers: NO_STORE });
}
