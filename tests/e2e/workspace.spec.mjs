import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("every navigation view renders on desktop and mobile, and notes survive reload", async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.locator("#skip").click();
  await expect(page.locator("#main h1")).toHaveText("Today");
  const routes = await page
    .locator("#sidebar .navlink")
    .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const hash of routes) {
      await page.evaluate((hash) => {
        location.hash = hash;
      }, hash);
      await expect(page.locator("#sidebar .active")).toHaveAttribute(
        "href",
        hash,
      );
      await expect(page.locator("#main h1")).toBeVisible();
      const actual = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(actual, hash + " at " + width).toBeLessThanOrEqual(width);
    }
  }
  await page.locator("#menu").click();
  await page.locator('#sidebar a[href="#notebook"]').click();
  await page.locator("[data-form=create] [name=name]").fill("Test pattern");
  await page.locator("[data-form=create] button").click();
  await expect(page.locator("#main h1")).toHaveText("Test pattern");
  await page.locator("[data-form=note] [name=notes]").fill("A personal clue");
  await page.locator("[data-form=note] button").click();
  await expect(page.locator("#toast")).toHaveText("Notes saved");
  await page.reload();
  await expect(page.locator("[data-form=note] [name=notes]")).toHaveValue(
    "A personal clue",
  );
  await page.evaluate(() => (location.hash = "interview"));
  await page.locator("[data-form=start] button").click();
  await expect(page.locator("[data-form=finish]")).toBeVisible();
  const title = await page.locator("article h3").first().innerText();
  await page.reload();
  await expect(page.locator("article h3").first()).toHaveText(title);
  for (const rating of await page.locator("[data-form=finish] select").all())
    await rating.selectOption("4");
  await page.locator("[data-form=finish] button").click();
  await expect(page.locator("[data-form=start]")).toBeVisible();
  expect(errors).toEqual([]);
});
test("cloud backup uses explicit confirmation, handles errors and downloads a verified snapshot", async ({
  page,
}) => {
  let saved,
    failRead = true;
  await page.route("https://example.test/**", async (route) => {
    const req = route.request();
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
    };
    if (req.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    if (req.url().includes("/auth/"))
      return route.fulfill({
        headers,
        json: {
          access_token: "mock",
          user: { id: "test", email: "test@example.test" },
        },
      });
    if (req.method() === "POST") {
      saved = req.postDataJSON();
      return route.fulfill({ status: 201, headers });
    }
    if (failRead) return route.fulfill({ status: 503, headers });
    return route.fulfill({
      headers,
      json: saved ? [{ ...saved, created_at: "2026-01-01T00:00:00Z" }] : [],
    });
  });
  await page.goto("/#integrations");
  for (const [key, value] of Object.entries({
    host: "https://example.test",
    key: "public",
    email: "test@example.test",
    password: "synthetic",
  }))
    await page.locator("[name=" + key + "]").fill(value);
  await page.locator("#cloud-auth button").click();
  await expect(page.locator("#cloud-status")).toContainText("503");
  await expect(page.locator("#cloud-upload")).toBeDisabled();
  failRead = false;
  await page.locator("#cloud-read").click();
  await expect(page.locator("#cloud-status")).toContainText("No cloud backup");
  expect(saved).toBeUndefined();
  page.on("dialog", (dialog) => dialog.accept());
  await page.locator("#cloud-upload").click();
  await expect(page.locator("#cloud-status")).toContainText("Version 1");
  const dl = page.waitForEvent("download");
  await page.locator("#cloud-download").click();
  const data = JSON.parse(await readFile(await (await dl).path(), "utf8"));
  expect(data.problems.length).toEqual(511);
  expect(JSON.stringify(data)).not.toContain("synthetic");
  await page.locator("#cloud-disconnect").click();
  await expect(page.locator("#cloud-auth")).toBeVisible();
});
test("a stale tab cannot overwrite completed practice or restore malformed backup", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.locator("#skip").click();
  await expect(page.locator("#main h1")).toHaveText("Today");
  const stale = await context.newPage();
  await stale.goto("/#settings");
  await stale.locator("[name=name]").fill("Stale test");
  await page.locator('#sidebar a[href="#a2z"]').click();
  await page.locator("[data-mark]").first().click();
  await expect(page.locator("#az-progress")).toContainText("1 / 453");
  await stale.getByRole("button", { name: "Save and continue" }).click();
  await expect(stale.locator("#save-error")).toBeVisible();
  await stale.reload();
  await expect(stale.locator("[name=name]")).toHaveValue("");
  await stale.locator('#sidebar a[href="#backup"]').click();
  await stale.locator("#file").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":1}'),
  });
  await expect(stale.locator("#restore")).toBeDisabled();
  await expect(stale.locator("#preview")).toContainText("Expected a complete");
  await stale.locator('#sidebar a[href="#a2z"]').click();
  await expect(stale.locator("#az-progress")).toContainText("1 / 453");
});
