// Event page addresses are settled here, before the page starts streaming, because a streamed
// page has already sent its status (200) by the time it could find out the event is missing:
// - an unknown id, or something that is not an id, gets the event not-found page with a 404;
// - the id of an event deleted by regrouping gets a permanent redirect to the event its story
//   joined, so an old shared link keeps working.
// The check asks the API for the status only. If the API cannot be reached the page renders and
// says so itself.
import { NextResponse, type NextRequest } from "next/server";

import { lookUpEvent } from "@/lib/api";
import { eventPath } from "@/lib/event";
import { themeById } from "@/lib/nav";

export const config = { matcher: ["/events/:id", "/email/unsubscribe", "/t/:theme"] };

export async function proxy(request: NextRequest) {
  // A theme that does not exist gets the site's not-found page with a 404 (app/t/unknown).
  if (request.nextUrl.pathname.startsWith("/t/")) {
    const theme = request.nextUrl.pathname.split("/")[2] ?? "";
    return themeById(theme) ? NextResponse.next() : NextResponse.rewrite(new URL("/t/unknown", request.url));
  }
  // One-click unsubscribe (RFC 8058, docs/api-email-and-teams.md): mail providers POST to the
  // link itself, which is also a page, so the post is handed to its route handler.
  if (request.nextUrl.pathname === "/email/unsubscribe") {
    if (request.method !== "POST") return NextResponse.next();
    const to = request.nextUrl.clone();
    to.pathname = "/api/email/unsubscribe";
    return NextResponse.rewrite(to);
  }
  const id = request.nextUrl.pathname.split("/")[2] ?? "";
  const found = await lookUpEvent(id);
  if (found.kind === "moved") {
    return NextResponse.redirect(new URL(eventPath(found.id), request.url), 308);
  }
  if (found.kind === "missing") {
    return NextResponse.rewrite(new URL("/events/unknown", request.url));
  }
  return NextResponse.next();
}
