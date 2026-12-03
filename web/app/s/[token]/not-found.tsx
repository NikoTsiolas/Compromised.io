// A shared link that leads nowhere: links last three months, so old ones in a chat end here (the
// phone audit, 2026-12-02).
import { AppShell } from "@/components/shell/app-shell";
import { NotHere } from "@/components/site/not-here";

export default function SharedNotFound() {
  return (
    <AppShell>
      <NotHere
        title="This shared link has ended"
        line="Shared links last three months, or this one may have been copied wrong. The incident may still be here: search for the company."
      />
    </AppShell>
  );
}
