// Shown for an incident address that leads nowhere: an id that never existed, or not an id at
// all. The site's own not-found page, worded for an incident (round 4 audit: "Event not found"
// and "Back to the feed" used words the site no longer uses).
import { NotHere } from "@/components/site/not-here";

export function EventNotFound() {
  return (
    <NotHere
      title="This incident isn’t here"
      line="There is no incident at this address. It may have been mistyped, or the link may be incomplete. Search, or start from a theme."
    />
  );
}
