// "This wasn't me" (docs/api-email-and-teams.md): removes an address from every team and blocks
// future team invitations to it. The page reads the token from the link's fragment and posts it
// here; nothing else is done with it.
import { accountApi } from "@/lib/account";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  let token: unknown;
  try {
    token = ((await request.json()) as { token?: unknown }).token;
  } catch {
    token = null;
  }
  if (typeof token !== "string" || !/^[A-Za-z0-9._~-]{10,512}$/.test(token))
    return Response.json({ error: "This link is not valid." }, { status: 400, headers: NO_STORE });
  const answer = await accountApi("/v1/email/never", { method: "POST", body: { token } }).catch(() => null);
  return Response.json(answer?.body ?? {}, { status: answer?.status ?? 502, headers: NO_STORE });
}
