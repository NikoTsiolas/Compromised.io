// The not-found page for event addresses: an unknown id (sent here by Proxy with a 404), or an
// event that disappeared between Proxy's check and the page's own request.
import { EventNotFound } from "@/components/event/event-not-found";
import { AppShell } from "@/components/shell/app-shell";

export default function NotFound() {
  return (
    <>
      {/* React places this in <head>; route metadata is not applied to a not-found render. */}
      <title>Incident not found · Compromised</title>
      <AppShell>
        <EventNotFound />
      </AppShell>
    </>
  );
}
