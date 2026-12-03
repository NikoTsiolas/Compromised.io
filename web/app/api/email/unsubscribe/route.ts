// Stop one kind of email, with no sign-in (docs/api-email-and-teams.md, "Unsubscribe"). Reached by
// the page's button and by mail providers' one-click post (proxy.ts hands POST /email/unsubscribe
// here). It accepts a post from anywhere, without a session or the forgery token, which is the
// point of one-click, so it does nothing but pass the signed token to the API.
import { accountApi } from "@/lib/account";

const NO_STORE = { "Cache-Control": "no-store" };
const TOKEN = /^[A-Za-z0-9._~-]{10,512}$/;

export async function POST(request: Request) {
  const url = new URL(request.url);
  let token = url.searchParams.get("token") ?? "";
  let oneClick = false;
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("form")) {
    const form = await request.formData().catch(() => null);
    const field = form?.get("token");
    if (typeof field === "string" && field) token = field;
    oneClick = form?.get("List-Unsubscribe") === "One-Click";
  }
  const answer = TOKEN.test(token) ? await accountApi("/v1/email/unsubscribe", { method: "POST", body: { token } }).catch(() => null) : null;
  const ok = answer?.status === 200;
  if (oneClick) return new Response(ok ? "Unsubscribed" : "This link is not valid.", { status: ok ? 200 : 400, headers: NO_STORE });
  const body = ok ? (answer!.body as { stopped: string; team: string | null }) : null;
  const done = body ? `done=${encodeURIComponent(body.stopped)}${body.team ? `&team=${encodeURIComponent(body.team)}` : ""}` : "error=1";
  return new Response(null, { status: 303, headers: { Location: `/email/unsubscribe?${done}`, ...NO_STORE } });
}
