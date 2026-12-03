// An unknown or expired shared link (round 1 phone audit, 2026-12-02: Dana's old link from a chat
// ended on the framework's bare 404). Shared links stop working after a while, so this is a page
// every old link reaches: it says so plainly and offers search and Home, inside the shell.
import { AppShell } from "@/components/shell/app-shell";
import { NotFoundView } from "@/components/shell/not-found-view";

export default function SharedLinkNotFound() {
  return (
    <>
      <title>Shared link not found · Compromised</title>
      <AppShell>
        <NotFoundView title="This shared link has expired or was typed wrong" slot="share-not-found">
          <p>
            Links people share from Compromised work for a limited time. Search for the company or
            the app it was about, or start from Home.
          </p>
        </NotFoundView>
      </AppShell>
    </>
  );
}
