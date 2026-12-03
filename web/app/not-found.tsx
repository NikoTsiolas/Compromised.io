// The site's not-found page (baseline audit, 2026-12-02, #1): any address that matches nothing,
// and a theme that does not exist. Inside the shell, so the menu, the way back, search and the
// theme switch stay; Next adds a noindex line and answers 404.
import { AppShell } from "@/components/shell/app-shell";
import { NotFoundView } from "@/components/shell/not-found-view";

export default function NotFound() {
  return (
    <>
      {/* React places this in <head>; route metadata is not applied to a not-found render. */}
      <title>Page not found · Compromised</title>
      <AppShell>
        <NotFoundView title="There is no page at this address">
          <p>
            It may have been typed wrong, or the page has moved. Search for a company or an app, or
            start from one of these.
          </p>
        </NotFoundView>
      </AppShell>
    </>
  );
}
