// The suite's `test`, plus `offline()`: every spec file calls it once at its top, so that every
// request not for the app itself is answered locally (see images.ts) and no test ever contacts
// a publisher. It is a call, not a hook registered when this module loads, because a module is
// loaded once per worker and its hooks would then cover only the first spec file.
import { test } from "@playwright/test";

import { servePublisherImages } from "./images";

export function offline() {
  test.beforeEach(async ({ page }) => {
    await servePublisherImages(page);
    // Wait, after every navigation, until React has attached its handlers (components/site/
    // hydrated.tsx), so no test presses a control the page cannot answer yet. A page that never
    // hydrates (a 404 with no scripts) simply goes on after the wait.
    const settle = async () => {
      await page
        .waitForFunction(() => document.documentElement.dataset.hydrated !== undefined, undefined, {
          timeout: 15_000,
        })
        .catch(() => {});
    };
    const goto = page.goto.bind(page);
    page.goto = async (...args: Parameters<typeof page.goto>) => {
      const response = await goto(...args);
      await settle();
      return response;
    };
    const reload = page.reload.bind(page);
    page.reload = async (...args: Parameters<typeof page.reload>) => {
      const response = await reload(...args);
      await settle();
      return response;
    };
  });
}

export { test };
export { expect, type Page, type Request } from "@playwright/test";
