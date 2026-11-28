// Who the reader is, for the API's per-client rate limit (#14). Only the address, and only on
// Vercel, whose edge overwrites x-real-ip with the connecting client's address so a reader
// cannot write it themselves (https://vercel.com/docs/headers/request-headers). Anywhere else
// (local development, the browser suite) the header could be forged, so no reader is named and
// the API counts the request against the web server's own budget.
export function readerAddress(request: Request): string | null {
  if (process.env.VERCEL !== "1") return null;
  return request.headers.get("x-real-ip");
}
