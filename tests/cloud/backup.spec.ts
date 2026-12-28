import { expect, test, type Page } from "@playwright/test";

async function connectGoogle(page: Page, email: string) {
  await page.goto("/backup");
  const opening = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Google ने जोडा" }).click();
  const popup = await opening;
  // The emulator's stand-in for Google's own page.
  const known = popup.getByText(email);
  await popup.getByText("Add new account").waitFor();
  if (await known.count()) {
    await known.first().click();
  } else {
    await popup.getByText("Add new account").click();
    await popup.locator("#email-input").fill(email);
    await popup.locator("#sign-in").click();
  }
  await expect(page.getByRole("heading", { name: "आपोआप बॅकअप चालू आहे" })).toBeVisible();
  await backedUp(page);
}

const backedUp = (page: Page) => expect(page.getByText("सगळ्याचा बॅकअप झाला ✓")).toBeVisible({ timeout: 15_000 });

async function addEntry(page: Page, item: string, cost: string) {
  await page.getByRole("link", { name: "नवीन नोंद" }).click();
  await page.getByLabel("काय दिलं", { exact: true }).fill(item);
  await page.getByLabel("खर्च (₹)").fill(cost);
  await page.getByRole("button", { name: "सेव्ह करा" }).click();
  await expect(page.getByRole("heading", { level: 3, name: item })).toBeVisible();
}

test("every change is backed up by itself and comes back on a new phone", async ({ page, context, browser }) => {
  const email = `farmer-${Date.now()}@example.test`;

  // A ledger that already exists before backup is turned on.
  await page.goto("/navin-pik");
  await page.getByLabel("पीक", { exact: true }).fill("केळी");
  await page.getByRole("button", { name: "सेव्ह करा" }).click();
  await addEntry(page, "NPK", "1000");
  await connectGoogle(page, email);

  // Online: saved and backed up with nothing to press.
  await page.goto("/");
  await page.locator(".crop").click();
  await addEntry(page, "युरिया", "500");
  await page.getByRole("button", { name: "मागे" }).click();
  await backedUp(page);

  // Offline: it waits, says so, and goes by itself when the network returns.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.locator(".crop").click();
  await addEntry(page, "DAP", "250");
  await page.getByRole("button", { name: "मागे" }).click();
  await expect(page.getByText("1 बदलाचा बॅकअप इंटरनेट आल्यावर होईल")).toBeVisible({ timeout: 15_000 });
  await context.setOffline(false);
  await backedUp(page);

  const phone = await (await browser.newContext({ baseURL: "http://localhost:3210", locale: "mr-IN" })).newPage();
  await connectGoogle(phone, email);
  await phone.goto("/");
  await expect(phone.locator(".crop")).toContainText("₹1,750");

  // A different account sees nothing of it.
  const stranger = await (await browser.newContext({ baseURL: "http://localhost:3210", locale: "mr-IN" })).newPage();
  await connectGoogle(stranger, `other-${Date.now()}@example.test`);
  await stranger.goto("/");
  await expect(stranger.getByText("पहिलं पीक जोडा")).toBeVisible();
});
