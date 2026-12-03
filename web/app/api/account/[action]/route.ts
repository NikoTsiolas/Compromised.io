// Account actions (#24). PLUMBING: plain HTML form posts from the bare /sign-in and
// /my-services pages, answered with a redirect (303) so they work without script. The design
// session (#23) may keep these handlers and replace the pages.
//
// Every action must come from this site's own pages: the browser's Origin header (or, where a
// browser sends none, Sec-Fetch-Site) must say so, and every action of a signed-in reader also
// carries the request-forgery token the page was given, which the API checks against the
// session. The session cookie is SameSite=Lax, so another site's form cannot send it either.
import { NextResponse, type NextRequest } from "next/server";

import {
  accountApi,
  BINDING_COOKIE,
  bindingCookie,
  newBinding,
  SESSION_COOKIE,
  sessionCookie,
} from "@/lib/account";
import { maskAddress, SENT_TO_COOKIE } from "@/lib/account-cookies";
import { readerAddress } from "@/lib/reader";

const MAX_FORM_BYTES = 16 * 1024;
// Session and service ids are UUIDs. Anything else is refused before it reaches a URL, so no
// value (such as "..") can turn a request about one id into a request about another path.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest, ctx: RouteContext<"/api/account/[action]">) {
  if (!fromThisSite(request)) {
    return Response.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_FORM_BYTES) {
    return Response.json({ error: "Too large" }, { status: 413, headers: NO_STORE });
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400, headers: NO_STORE });
  }
  const field = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : null;
  };
  const session = request.cookies.get(SESSION_COOKIE)?.value ?? null;
  const csrf = field("csrf");
  const reader = readerAddress(request);
  // A relative Location: Next.js may know its own address by another name than the browser
  // used (localhost against 127.0.0.1), and the browser resolves it against the page's own.
  const go = (path: string) =>
    new NextResponse(null, { status: 303, headers: { Location: path, ...NO_STORE } });

  switch ((await ctx.params).action) {
    case "sign-in": {
      const binding = newBinding();
      const answer = await accountApi("/v1/auth/links", {
        method: "POST",
        body: { email: field("email") ?? "", binding },
        reader,
      });
      if (answer.status === 202) {
        const response = go("/sign-in?sent=1");
        response.cookies.set(BINDING_COOKIE, binding, bindingCookie);
        // the masked address, for "Check your email" on this browser only (never in the URL)
        const masked = maskAddress(field("email") ?? "");
        if (masked) response.cookies.set(SENT_TO_COOKIE, masked, { ...bindingCookie, maxAge: 15 * 60 });
        return response;
      }
      if (answer.status === 503) return go("/sign-in?error=off");
      if (answer.status === 429) return go("/sign-in?error=busy");
      return go("/sign-in?error=email");
    }

    case "open-link": {
      const token = field("token") ?? "";
      const email = field("email");
      const answer = await accountApi("/v1/auth/sessions", {
        method: "POST",
        body: {
          token,
          binding: request.cookies.get(BINDING_COOKIE)?.value ?? "",
          ...(email !== null ? { email } : {}),
        },
        session,
        reader,
      });
      if (answer.status === 201) {
        const body = answer.body as { session: string; new_account: boolean };
        const response = go(body.new_account ? "/my-services?new=1" : "/my-services");
        response.cookies.set(SESSION_COOKIE, body.session, sessionCookie);
        response.cookies.set(BINDING_COOKIE, "", { ...bindingCookie, maxAge: 0 });
        return response;
      }
      if (answer.status === 403) {
        // Opened in a browser that did not ask for the link: ask for the address. The token goes
        // back in the fragment, which browsers never send to a server.
        const tried = email !== null ? "&wrong=1" : "";
        return go(`/sign-in/link?confirm=1${tried}#token=${encodeURIComponent(token)}`);
      }
      return go("/sign-in?error=link");
    }

    case "sign-out": {
      await accountApi("/v1/auth/sign-out", { method: "POST", session, csrf, reader });
      const response = go("/");
      response.cookies.set(SESSION_COOKIE, "", { ...sessionCookie, maxAge: 0 });
      return response;
    }

    case "add-service": {
      const key = field("key");
      const name = field("name");
      const answer = await accountApi("/v1/account/services", {
        method: "POST",
        body: key ? { key } : { name: name ?? "" },
        session,
        csrf,
        reader,
      });
      return go(answer.status === 201 ? "/my-services" : "/my-services?error=service");
    }

    case "remove-service": {
      const id = field("id") ?? "";
      if (!UUID.test(id)) return go("/my-services");
      await accountApi(`/v1/account/services/${id}`, { method: "DELETE", session, csrf, reader });
      return go("/my-services");
    }

    case "import": {
      const names = form.getAll("names").filter((n): n is string => typeof n === "string");
      const answer = await accountApi("/v1/account/services/import", {
        method: "POST",
        body: { names },
        session,
        csrf,
        reader,
      });
      return go(answer.status === 200 ? "/my-services?imported=1" : "/my-services?error=import");
    }

    case "email": {
      // v1 (#27): the reader's own alerts and weekly email; both start off.
      const answer = await accountApi("/v1/account/email", {
        method: "PUT",
        body: { alerts: field("alerts") === "on", digest: field("digest") === "on" },
        session,
        csrf,
        reader,
      });
      return go(answer.status === 200 ? "/my-services?emailed=1#email" : "/my-services?error=email#email");
    }

    case "display-name": {
      // v1 layouts (#29): the name a share link can carry; empty clears it.
      const value = (field("display_name") ?? "").trim();
      const answer = await accountApi("/v1/account/display-name", {
        method: "PUT",
        body: { display_name: value || null },
        session,
        csrf,
        reader,
      });
      return go(answer.status === 200 ? "/my-services?named=1#account" : "/my-services?error=name#account");
    }

    case "end-session": {
      const id = field("id") ?? "";
      if (!UUID.test(id)) return go("/my-services");
      await accountApi(`/v1/account/sessions/${id}`, { method: "DELETE", session, csrf, reader });
      return go("/my-services");
    }

    case "export": {
      // Not a change, but posted with the forgery token like one, so another site cannot have
      // the browser fetch it (it could not read the answer either: no CORS).
      const check = await accountApi("/v1/account", { session, reader });
      const known = check.status === 200 ? (check.body as { csrf_token: string }) : null;
      if (!known || known.csrf_token !== csrf) {
        return Response.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
      }
      const answer = await accountApi("/v1/account/export", { session, reader });
      if (answer.status !== 200) return go("/my-services?error=fresh");
      return new Response(JSON.stringify(answer.body, null, 2), {
        headers: {
          ...NO_STORE,
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": 'attachment; filename="compromised-account.json"',
        },
      });
    }

    case "delete": {
      const answer = await accountApi("/v1/account", { method: "DELETE", session, csrf, reader });
      if (answer.status !== 204) return go("/my-services?error=fresh");
      const response = go("/sign-in?deleted=1");
      response.cookies.set(SESSION_COOKIE, "", { ...sessionCookie, maxAge: 0 });
      return response;
    }

    default:
      return Response.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
  }
}

/** Whether the request came from one of this site's own pages. Browsers send Sec-Fetch-Site
 * on every request and no page can set it, so it decides when present. Otherwise the Origin
 * must name the host the request was sent to (the Host header). Origin alone is not enough:
 * this site's Referrer-Policy is no-referrer, under which Chrome sends "Origin: null" on its own
 * form posts. A request with neither is refused. */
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
