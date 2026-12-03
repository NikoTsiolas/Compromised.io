// Where Proxy (proxy.ts) sends a theme address that leads nowhere, as it does for events
// (app/events/unknown): it calls notFound() while the build prerenders it, so it is served with a
// real HTTP 404 and the site's not-found page. The theme page itself streams, so by the time it
// could find out the theme is unknown it has already answered 200.
import { notFound } from "next/navigation";

export default function UnknownTheme() {
  notFound();
}
