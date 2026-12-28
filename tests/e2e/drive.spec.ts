import { expect, test, type BrowserContext, type Page } from "@playwright/test";

/** Stands in for Google: the sign-in script and the few Drive calls the app makes. One per account. */
class FakeGoogle {
  files = new Map<string, { device: string; text: string; version: number }>();
  /** Raised to make every permission given so far run out. */
  generation = 0;
  scope = "https://www.googleapis.com/auth/drive.file";
  asked: { login_hint?: string }[] = [];

  async attach(context: BrowserContext) {
    await context.exposeFunction("fakeGoogleAsk", (options: { login_hint?: string }) => {
      this.asked.push(options);
      return { access_token: `token-${this.generation}`, expires_in: 3599, scope: this.scope };
    });
    await context.route("https://accounts.google.com/gsi/client", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `window.google = { accounts: { oauth2: { initTokenClient: (o) => ({ requestAccessToken: async () =>
          o.callback(await window.fakeGoogleAsk({ login_hint: o.login_hint })) }) } } };`,
      }),
    );
    await context.route("https://www.googleapis.com/**", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
      const json = (body: unknown, status = 200) => route.fulfill({ status, headers, json: body });
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      if (request.headers().authorization !== `Bearer token-${this.generation}`) return json({}, 401);
      const id = url.pathname.split("/files/")[1];
      if (url.pathname.endsWith("/about")) return json({ user: { emailAddress: "farmer@example.test" } });
      if (request.method() === "PATCH") {
        const file = this.files.get(id)!;
        this.files.set(id, { ...file, text: request.postData()!, version: file.version + 1 });
        return json({ id });
      }
      if (request.method() === "POST") {
        const parts = request.postData()!.split(/\r\n\r\n|\r\n--/).filter((p) => p.startsWith("{"));
        const { appProperties } = JSON.parse(parts[0]);
        const made = `f${this.files.size}`;
        this.files.set(made, { device: appProperties.device, text: parts[1], version: 1 });
        return json({ id: made });
      }
      if (id) return route.fulfill({ headers, contentType: "text/plain; charset=utf-8", body: this.files.get(id)!.text });
      return json({
        files: [...this.files].map(([fileId, f]) => ({
          id: fileId, md5Checksum: `${fileId}-${f.version}`, appProperties: { app: "sheti-vahi", device: f.device },
        })),
      });
    });
  }
}

const backedUp = (page: Page) => expect(page.getByText("सगळ्याचा बॅकअप झाला ✓")).toBeVisible();

async function connect(page: Page) {
  await page.goto("/backup");
  await page.getByRole("button", { name: "Google Drive जोडा" }).click();
  await backedUp(page);
}

async function addEntry(page: Page, item: string, cost: string) {
  await page.getByRole("link", { name: "नवीन नोंद" }).click();
  await page.getByLabel("काय दिलं", { exact: true }).fill(item);
  await page.getByLabel("खर्च (₹)").fill(cost);
  await page.getByRole("button", { name: "सेव्ह करा" }).click();
  await expect(page.getByRole("heading", { level: 3, name: item })).toBeVisible();
}

async function startLedger(page: Page) {
  await page.goto("/navin-pik");
  await page.getByLabel("पीक", { exact: true }).fill("केळी");
  await page.getByRole("button", { name: "सेव्ह करा" }).click();
  await addEntry(page, "NPK", "1000");
}

test("each change goes to Drive by itself and comes back on a new phone", async ({ page, context, browser }) => {
  const google = new FakeGoogle();
  await google.attach(context);
  await startLedger(page);
  await connect(page);
  await page.goto("/");
  await backedUp(page);
  await page.locator(".crop").click();
  await addEntry(page, "युरिया", "500");
  await page.getByRole("button", { name: "मागे" }).click();
  await backedUp(page);
  expect([...google.files.values()][0].text).toContain("युरिया");

  await context.setOffline(true);
  await page.locator(".crop").click();
  await addEntry(page, "DAP", "250");
  await page.getByRole("button", { name: "मागे" }).click();
  await expect(page.getByText("1 बदलाचा बॅकअप इंटरनेट आल्यावर होईल")).toBeVisible();
  await context.setOffline(false);
  await backedUp(page);

  const other = await browser.newContext({ baseURL: "http://localhost:3210", locale: "mr-IN" });
  await google.attach(other);
  const phone = await other.newPage();
  await connect(phone);
  await phone.goto("/");
  await expect(phone.locator(".crop")).toContainText("₹1,750");
  expect(google.files.size).toBe(2);
  await other.close();
});

test("when Google's permission runs out, one tap sends what was waiting", async ({ page, context }) => {
  const google = new FakeGoogle();
  await google.attach(context);
  await startLedger(page);
  await connect(page);
  google.generation++;
  await page.goto("/");
  await page.locator(".crop").click();
  await expect(page.getByRole("button", { name: "बॅकअप करा" })).toBeHidden();
  await addEntry(page, "युरिया", "500");
  await expect(page.getByText("1 बदलाचा बॅकअप बाकी आहे.")).toBeVisible();
  await page.getByRole("button", { name: "बॅकअप करा" }).click();
  await expect(page.getByRole("button", { name: "बॅकअप करा" })).toBeHidden();
  await expect.poll(() => [...google.files.values()][0].text).toContain("युरिया");
  // Google is told which account, so it need not ask again.
  expect(google.asked.map((a) => a.login_hint)).toEqual([undefined, "farmer@example.test"]);
});

test("explains a refused permission, and turning it off keeps the ledger", async ({ page, context }) => {
  const google = new FakeGoogle();
  await google.attach(context);
  await startLedger(page);
  const drive = google.scope;
  google.scope = "openid";
  await page.goto("/backup");
  await page.getByRole("button", { name: "Google Drive जोडा" }).click();
  await expect(page.getByText("Drive ची परवानगी मिळाली नाही")).toBeVisible();
  google.scope = drive;
  await page.getByRole("button", { name: "Google Drive जोडा" }).click();
  await backedUp(page);
  await page.getByRole("button", { name: "Drive बॅकअप बंद करा" }).click();
  await expect(page.getByRole("button", { name: "Google Drive जोडा" })).toBeVisible();
  await page.goto("/");
  await expect(page.locator(".crop")).toContainText("₹1,000");
});
