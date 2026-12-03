// The account cookies' names (#24), apart from lib/account.ts (server-only: node:crypto), so
// the menu can tell whether a session cookie is present.
export const SESSION_COOKIE = "__Host-compromised-session";
export const BINDING_COOKIE = "__Host-compromised-sign-in";
/** "Check your email" names the address the link went to, masked ("n•••@example.com"), from this
 * cookie: set on this browser only when a link is sent, for as long as the link works (15 minutes),
 * so no address is ever in a URL or a log. */
export const SENT_TO_COOKIE = "__Host-compromised-sent-to";

/** "n•••@example.com": the first letter of the address and its domain. */
export function maskAddress(email: string): string | null {
  const at = email.trim().lastIndexOf("@");
  if (at < 1 || at === email.trim().length - 1) return null;
  const e = email.trim();
  return `${e[0]}•••${e.slice(at)}`.slice(0, 120);
}
