// Accounts (#24), the web server's side. PLUMBING for the design session (#23) to build on: the
// browser never talks to the API. It holds two cookies on the site's own domain, both HttpOnly
// (no script can read them), Secure and host-only (the __Host- prefix):
// - the session cookie (SameSite=Lax), whose value the API minted at sign-in; this server passes
//   it on in X-Compromised-Session with the shared WEB_SERVER_TOKEN;
// - the sign-in binding cookie (SameSite=Strict, 15 minutes), a random value set when the reader
//   asks for a link; the API stores only its hash, and a link opened in a browser without it
//   must be confirmed by typing the address it was sent to.
// Every change also carries the request-forgery token the page was given (a hidden form field,
// passed on in X-Compromised-CSRF) and must come from this site's own origin.
// Server-side only (node:crypto, next/headers). The flow is written down in
// docs/wiki/stack-and-hosting.md, "Accounts as built".
import { randomBytes } from "node:crypto";

import { cookies } from "next/headers";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";

import { BINDING_COOKIE, SESSION_COOKIE } from "@/lib/account-cookies";

export { BINDING_COOKIE, SESSION_COOKIE };
// The API ends a session 30 days after its last use and 180 days after sign-in; the cookie lasts
// as long as the longest a session can, and the API decides.
export const SESSION_MAX_AGE = 180 * 24 * 60 * 60;
export const BINDING_MAX_AGE = 15 * 60;

export const sessionCookie = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_MAX_AGE,
};
export const bindingCookie = {
  httpOnly: true,
  secure: true,
  sameSite: "strict" as const,
  path: "/",
  maxAge: BINDING_MAX_AGE,
};

export function newBinding(): string {
  return randomBytes(32).toString("base64url");
}

export type ApiAnswer = { status: number; body: unknown; retryAfter: string | null };

/** One request to the API's account routes, with the shared secret and, when given, the
 * session, the forgery token and the reader's address (for the per-client limits). */
export async function accountApi(
  path: string,
  init: {
    method?: string;
    body?: unknown;
    session?: string | null;
    csrf?: string | null;
    reader?: string | null;
  } = {},
): Promise<ApiAnswer> {
  const headers: Record<string, string> = {};
  const token = process.env.WEB_SERVER_TOKEN;
  if (token) headers["x-compromised-web"] = token;
  if (init.reader) headers["x-compromised-client"] = init.reader;
  if (init.session) headers["x-compromised-session"] = init.session;
  if (init.csrf) headers["x-compromised-csrf"] = init.csrf;
  if (init.body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(new URL(path, API_URL), {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { status: response.status, body, retryAfter: response.headers.get("retry-after") };
}

/** The session token from this request's cookie, for server components. */
export async function currentSession(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export type Account = {
  email: string;
  /** The name a share link can carry (v1 layouts, #29); null until set. */
  display_name?: string | null;
  created_at: string;
  csrf_token: string;
  session: { id: string; signed_in_at: string; fresh_until: string };
};

export type Service = {
  id: string;
  key: string | null;
  name: string;
  logo_key: string | null;
  /** The most urgent verdict among the incidents that involve it, or null (contract section 13). */
  level?: import("@/lib/api").VerdictLevel | null;
};

export type SessionRow = {
  id: string;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  current: boolean;
};
