import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

function daysAgo(n: number): string {
  const d = new Date(Date.now() - n * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

const total = (page: Page) => page.locator(".dock-total strong");
const save = (page: Page) => page.getByRole("button", { name: "सेव्ह करा" }).click();

async function addCrop(page: Page, name: string, planted: number) {
  await page.goto("/navin-pik");
  await page.getByLabel("पीक", { exact: true }).fill(name);
  await page.getByLabel("लागवडीची तारीख").fill(daysAgo(planted));
  await save(page);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

async function addFertiliser(page: Page, item: string, cost: string, ago = 0) {
  await page.getByRole("link", { name: "नवीन नोंद" }).click();
  await page.getByLabel("तारीख").fill(daysAgo(ago));
  await page.getByLabel("काय दिलं", { exact: true }).fill(item);
  await page.getByLabel("खर्च (₹)").fill(cost);
  await save(page);
  await expect(page.getByRole("heading", { level: 3, name: item }).first()).toBeVisible();
}

async function offlineReady(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

test("the example from the plan: two entries, day numbers and a running total", async ({ page }) => {
  await addCrop(page, "केळी", 10);
  await addFertiliser(page, "NPK", "1000", 10);
  await expect(total(page)).toHaveText("₹1,000");
  await addFertiliser(page, "युरिया", "१०००");
  await expect(total(page)).toHaveText("₹2,000");
  await expect(page.locator(".row-day b")).toHaveText(["10", "लागवड"]);

  await page.getByRole("button", { name: "मागे" }).click();
  await expect(page.locator(".crop")).toContainText("10");
  await expect(page.locator(".crop")).toContainText("₹2,000");
});

test("labour is worked out, extra boxes add up, and typed names come back", async ({ page }) => {
  await addCrop(page, "हरभरा", 30);
  await page.getByRole("link", { name: "नवीन नोंद" }).click();
  await page.getByRole("button", { name: "मजुरी" }).click();
  await page.getByLabel("माणसं").fill("4");
  await page.getByLabel("एकाची रोजी (₹)").fill("300");
  await page.getByRole("button", { name: "डबा जोडा" }).click();
  const box = page.getByRole("region", { name: "डबा 1" });
  await box.getByLabel("नाव", { exact: true }).fill("ठिबक पाइप");
  await box.getByLabel("रुपये (₹)").fill("500");
  await expect(total(page)).toHaveText("₹1,700");
  await save(page);
  await expect(total(page)).toHaveText("₹1,700");

  // Changing the workers later changes the cost.
  await page.locator(".row").click();
  await page.getByLabel("माणसं").fill("5");
  await save(page);
  await expect(total(page)).toHaveText("₹2,000");

  await page.getByRole("link", { name: "नवीन नोंद" }).click();
  await page.getByRole("button", { name: "डबा जोडा" }).click();
  await expect(page.getByRole("button", { name: "ठिबक पाइप" })).toBeVisible();
});

test("profit and spend per kind", async ({ page }) => {
  await addCrop(page, "हरभरा", 120);
  await addFertiliser(page, "DAP", "50000", 100);
  await page.getByRole("link", { name: "हिशोब" }).click();
  await page.getByRole("link", { name: "माल विकला" }).click();
  await page.getByLabel("किती").fill("12");
  await page.getByLabel("एका क्विंटलचा भाव (₹)").fill("6000");
  await save(page);
  await expect(page.locator(".verdict")).toContainText("नफा (खर्चाच्या 44%)");
  await expect(page.locator(".verdict")).toContainText("₹22,000");
  await expect(page.locator(".kinds")).toContainText("खत 100%");
});

test("works with the network off, from a cold start", async ({ page, context }) => {
  await page.goto("/");
  await offlineReady(page);
  await context.setOffline(true);

  await addCrop(page, "मका", 5);
  await addFertiliser(page, "युरिया", "750");
  await expect(total(page)).toHaveText("₹750");

  // Closing and reopening while still offline: every page loads and the data is there.
  await page.close();
  const again = await context.newPage();
  for (const path of ["/pik?id=x", "/nond", "/hishob", "/vikri", "/navin-pik", "/shodh", "/backup", "/privacy", "/"]) {
    await again.goto(path);
    await expect(again.getByRole("heading", { level: 1 })).toBeVisible();
  }
  await expect(again.locator(".crop")).toContainText("₹750");
});

test("a half-written entry survives the app being closed", async ({ page, context }) => {
  await addCrop(page, "ऊस", 1);
  await page.getByRole("link", { name: "नवीन नोंद" }).click();
  await page.getByLabel("काय दिलं", { exact: true }).fill("शेणखत");
  await page.getByLabel("रिमार्क").fill("पाच ट्रॅक्टर");
  const url = page.url();
  await page.close();
  const again = await context.newPage();
  await again.goto(url);
  await expect(again.getByLabel("रिमार्क")).toHaveValue("पाच ट्रॅक्टर");
  await expect(again.getByLabel("काय दिलं", { exact: true })).toHaveValue("शेणखत");
});

test("mistakes are explained and nothing is saved", async ({ page }) => {
  await addCrop(page, "गहू", 1);
  await page.getByRole("link", { name: "नवीन नोंद" }).click();
  await page.getByLabel("खर्च (₹)").fill("हजार");
  await save(page);
  await expect(page.getByText("काय दिलं ते टाका")).toBeVisible();
  await expect(page.getByText("फक्त आकडा टाका")).toBeVisible();
  await expect(page).toHaveURL(/nond/);
});

test("backup moves everything to a new phone", async ({ page, browser }) => {
  await addCrop(page, "कांदा", 20);
  await addFertiliser(page, "पोटॅश", "1234");
  await page.goto("/backup");
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "फोनमध्ये सेव्ह करा" }).click();
  const path = await (await waiting).path();
  expect(JSON.parse(await readFile(path, "utf8")).entries).toHaveLength(1);

  const phone = await (await browser.newContext({ baseURL: "http://localhost:3210" })).newPage();
  await phone.goto("/backup");
  await phone.locator("input[type=file]").setInputFiles({ name: "x.txt", mimeType: "text/plain", buffer: Buffer.from("junk") });
  await expect(phone.getByRole("status")).toContainText("काहीही बदललं नाही");
  await phone.locator("input[type=file]").setInputFiles(path);
  await expect(phone.getByRole("status")).toContainText("2 नोंदी परत आणल्या");
  await phone.goto("/");
  await expect(phone.locator(".crop")).toContainText("₹1,234");
});

test("search by name and day, then delete", async ({ page }) => {
  await addCrop(page, "केळी", 40);
  await addFertiliser(page, "युरिया", "600", 3);
  await addFertiliser(page, "बोरॉन", "200", 2);
  await page.goto("/shodh");
  await page.getByLabel("काय शोधायचं").fill("केळी युरिया");
  await expect(page.getByRole("status")).toHaveText("1 नोंद, एकूण ₹600");
  await page.getByRole("button", { name: "शोध पुसा" }).click();
  await page.getByLabel("तारीख").fill(daysAgo(2));
  await expect(page.getByRole("status")).toHaveText("1 नोंद, एकूण ₹200");

  await page.locator(".row").click();
  await page.getByRole("button", { name: "नोंद काढून टाका" }).click();
  await page.getByRole("button", { name: "हो, काढा" }).click();
  // The form closes itself once the row is gone; leaving sooner can cancel the delete.
  await expect(page).toHaveURL(/shodh/);
  await page.goto("/");
  await expect(page.locator(".crop")).toContainText("₹600");
});
