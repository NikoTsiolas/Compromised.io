// Whether a request that changes something came from this site's own pages (#24): the browser's
// Sec-Fetch-Site, or where it sends none, an Origin matching the Host.
import type { NextRequest } from "next/server";

export function fromThisSite(request: NextRequest): boolean {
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
