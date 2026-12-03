// Signing a reader in through the development mail sink, as account.spec.ts does (no email is
// ever sent), then adding their services on My services.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import { mailSinkDir } from "./env";
import { expect, type Page } from "./test";

export async function signInWith(page: Page, services: string[] = []) {
  const address = `reader-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(address);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByRole("status")).toContainText("Check your email");
  let link: string | undefined;
  for (let attempt = 0; attempt < 50 && !link; attempt++) {
    for (const name of (await readdir(mailSinkDir).catch(() => [] as string[])).sort().reverse()) {
      const message = JSON.parse(await readFile(join(mailSinkDir, name), "utf8"));
      if (message.to === address) link = /http:\/\/\S+\/sign-in\/link#token=[A-Za-z0-9_-]+/.exec(message.text)?.[0];
      if (link) break;
    }
    if (!link) await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await page.goto(link!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByTestId("account-email")).toHaveText(address);
  for (const name of services) {
    await page.getByLabel("Add a service").fill(name);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("list", { name: "Your services", exact: true })).toContainText(name);
  }
}
