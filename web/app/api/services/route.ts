// A signed-in reader's services, changed from the service picker without leaving it (v1 layouts,
// #29): add one by catalog key or by name, or remove one by id. JSON in and out; the same guards
// as the account actions (this site's own pages, and the request-forgery token).
import type { NextRequest } from "next/server";

import { accountApi, SESSION_COOKIE, type Service } from "@/lib/account";
import { fromThisSite } from "@/lib/origin";
import { readerAddress } from "@/lib/reader";

const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  if (!fromThisSite(request)) return Response.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  const session = request.cookies.get(SESSION_COOKIE)?.value ?? null;
  if (!session) return Response.json({ error: "Sign in first" }, { status: 401, headers: NO_STORE });
  let body: { action?: unknown; key?: unknown; name?: unknown; id?: unknown; csrf?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400, headers: NO_STORE });
  }
  const csrf = typeof body.csrf === "string" ? body.csrf : null;
  const reader = readerAddress(request);
  if (body.action === "add") {
    const key = typeof body.key === "string" && body.key ? body.key : null;
    const name = typeof body.name === "string" ? body.name : "";
    const answer = await accountApi("/v1/account/services", { method: "POST", body: key ? { key } : { name }, session, csrf, reader });
    return Response.json(answer.body ?? {}, { status: answer.status, headers: NO_STORE });
  }
  if (body.action === "remove" && typeof body.id === "string" && UUID.test(body.id)) {
    const answer = await accountApi(`/v1/account/services/${body.id}`, { method: "DELETE", session, csrf, reader });
    if (answer.status !== 204) return Response.json(answer.body ?? {}, { status: answer.status, headers: NO_STORE });
    const list = await accountApi("/v1/account/services", { session, reader });
    return Response.json({ services: (list.body as { services: Service[] } | null)?.services ?? [] }, { headers: NO_STORE });
  }
  return Response.json({ error: "Bad request" }, { status: 400, headers: NO_STORE });
}
