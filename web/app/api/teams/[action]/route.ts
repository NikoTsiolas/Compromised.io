// Team changes (v1, #27; docs/api-email-and-teams.md, section 2): plain form posts from the team
// pages, answered with a redirect (303) so they work without script, with the same guards as the
// account actions: this site's own pages, the session cookie and the page's forgery token.
// Ids are UUIDs and refused otherwise, so no value can turn one request into another path.
import { NextResponse, type NextRequest } from "next/server";

import { accountApi, SESSION_COOKIE } from "@/lib/account";
import { fromThisSite } from "@/lib/origin";
import { readerAddress } from "@/lib/reader";

const NO_STORE = { "Cache-Control": "no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_FORM_BYTES = 16 * 1024;

export async function POST(request: NextRequest, ctx: RouteContext<"/api/teams/[action]">) {
  if (!fromThisSite(request)) return Response.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  if (Number(request.headers.get("content-length") ?? "0") > MAX_FORM_BYTES)
    return Response.json({ error: "Too large" }, { status: 413, headers: NO_STORE });
  const form = await request.formData().catch(() => null);
  if (!form) return Response.json({ error: "Bad request" }, { status: 400, headers: NO_STORE });
  const field = (name: string) => {
    const v = form.get(name);
    return typeof v === "string" ? v : null;
  };
  const session = request.cookies.get(SESSION_COOKIE)?.value ?? null;
  const csrf = field("csrf");
  const reader = readerAddress(request);
  const team = field("team") ?? "";
  const go = (path: string) => new NextResponse(null, { status: 303, headers: { Location: path, ...NO_STORE } });
  const api = (path: string, method: string, body?: unknown) => accountApi(path, { method, body, session, csrf, reader });
  const back = (query: string) => go(`/teams/${team}?${query}`);
  const said = (answer: { status: number; body: unknown }, ok: string) => {
    if (answer.status >= 200 && answer.status < 300) return back(`done=${ok}`);
    const detail = (answer.body as { detail?: unknown } | null)?.detail;
    return back(`error=${encodeURIComponent(typeof detail === "string" ? detail.slice(0, 200) : "That did not work. Please try again.")}`);
  };

  const action = (await ctx.params).action;
  if (action === "create") {
    const answer = await api("/v1/teams", "POST", { name: field("name") ?? "" });
    if (answer.status === 201) return go(`/teams/${(answer.body as { id: string }).id}?done=created`);
    const detail = (answer.body as { detail?: unknown } | null)?.detail;
    return go(`/teams?error=${encodeURIComponent(typeof detail === "string" ? detail.slice(0, 200) : "The team could not be made.")}`);
  }
  if (!UUID.test(team)) return go("/teams");
  const id = (name: string) => {
    const v = field(name) ?? "";
    return UUID.test(v) ? v : null;
  };

  switch (action) {
    case "add-tool": {
      const key = field("key");
      const name = (field("name") ?? "").trim();
      return said(await api(`/v1/teams/${team}/tools`, "POST", key ? { key } : { name }), "tool");
    }
    case "remove-tool": {
      const tool = id("tool");
      return tool ? said(await api(`/v1/teams/${team}/tools/${tool}`, "DELETE"), "removed") : back("");
    }
    case "add-channel": {
      const kind = field("kind") === "teams" ? "teams" : "slack";
      const problem = channelProblem(kind, (field("url") ?? "").trim());
      if (problem) return back(`error=${encodeURIComponent(problem)}`);
      const label = (field("label") ?? "").trim();
      return said(await api(`/v1/teams/${team}/channels`, "POST", { kind, url: field("url") ?? "", ...(label ? { label } : {}) }), "channel");
    }
    case "test-channel": {
      const channel = id("channel");
      if (!channel) return back("");
      const answer = await api(`/v1/teams/${team}/channels/${channel}/test`, "POST");
      const body = answer.body as { ok?: boolean; reason?: string } | null;
      if (answer.status === 200 && body?.ok) return back("done=tested");
      if (answer.status === 200) return back(`error=${encodeURIComponent((body?.reason ?? "The test post did not arrive.").slice(0, 200))}`);
      return said(answer, "tested");
    }
    case "enable-channel": {
      const channel = id("channel");
      return channel ? said(await api(`/v1/teams/${team}/channels/${channel}/enable`, "POST"), "enabled") : back("");
    }
    case "remove-channel": {
      const channel = id("channel");
      return channel ? said(await api(`/v1/teams/${team}/channels/${channel}`, "DELETE"), "removed") : back("");
    }
    case "invite": {
      return said(await api(`/v1/teams/${team}/recipients`, "POST", { email: (field("email") ?? "").trim() }), "invited");
    }
    case "remove-recipient": {
      const recipient = id("recipient");
      return recipient ? said(await api(`/v1/teams/${team}/recipients/${recipient}`, "DELETE"), "removed") : back("");
    }
    case "leave": {
      const member = id("member");
      if (!member) return back("");
      const answer = await api(`/v1/teams/${team}/members/${member}`, "DELETE");
      return answer.status === 204 ? go("/teams?done=left") : said(answer, "left");
    }
    case "delete": {
      if (field("confirm") !== "yes") return back("");
      const answer = await api(`/v1/teams/${team}`, "DELETE");
      return answer.status === 204 ? go("/teams?done=deleted") : said(answer, "deleted");
    }
    default:
      return back("");
  }
}

/** A plain reason a pasted address cannot be the chosen kind of channel, before the API is asked
 * (round 3: a Slack address with Microsoft Teams chosen, or an http:// address, got one generic
 * message). Null when it looks right; the API still checks it. */
function channelProblem(kind: "slack" | "teams", url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return "Paste the whole webhook address, starting https://.";
  }
  if (u.protocol !== "https:") return "The address must start https://, not http://.";
  const slack = u.hostname === "hooks.slack.com";
  const teams = u.hostname.endsWith(".logic.azure.com") || u.hostname.endsWith(".environment.api.powerplatform.com");
  if (kind === "teams" && slack) return "That is a Slack address. Choose Slack, or paste the address Microsoft Teams gave you.";
  if (kind === "slack" && teams) return "That is a Microsoft Teams address. Choose Microsoft Teams, or paste the address Slack gave you.";
  if (kind === "slack" && !slack) return "A Slack webhook address starts https://hooks.slack.com/. Copy it from the Incoming Webhooks app.";
  if (kind === "teams" && !teams) return "Use the address the Workflows app in Microsoft Teams gives you; it ends in logic.azure.com or powerplatform.com.";
  return null;
}
