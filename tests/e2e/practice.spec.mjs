import { test, expect } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";

test("practice, delayed blind recall, both passes, backup, offline logging and mobile navigation", async ({
  page,
  context,
}) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("dialog", (dialog) => dialog.accept());
  const route = async (path) => {
    await page.evaluate((hash) => {
      location.hash = hash;
    }, path);
    await expect(page).toHaveURL(new RegExp("#" + path + "$"));
  };
  const screenshot = async (name) => {
    if (process.env.DSA_SCREENSHOTS) {
      await mkdir("docs/screenshots", { recursive: true });
      await page.screenshot({ path: "docs/screenshots/" + name + ".png" });
    }
  };
  await page.clock.setFixedTime(new Date("2026-04-01T04:30:00Z"));
  await page.goto("/");
  await page.getByLabel("Display name").fill("Demo workspace");
  await page.getByLabel("Placement or completion date").fill("2026-07-30");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.locator("#main h1")).toHaveText("Today");
  await page.locator('#sidebar a[href="#problems"]').click();
  await page.locator("#pr-add").click();
  await page
    .locator("#pr-rows")
    .fill(
      "id,title,url,topic,pattern,difficulty\nsynthetic,Synthetic boundary exercise,https://example.com/practice,Arrays,Hidden invariant,Easy",
    );
  await page.locator("#pr-primary-sheet").check();
  await page.locator("#pr-check").click();
  await expect(page.locator("#pr-preview")).toContainText("1 new");
  await page.locator("#pr-import").click();
  await expect(page.locator("dialog.pr-dialog")).toHaveCount(0);
  await page.locator('#sidebar a.navlink[href="#today"]').click();
  await screenshot("today");
  await page.locator("#start").click();
  await expect(page.locator("#pr-clock")).toBeVisible();
  await page.locator("#pr-pad").fill("Private scratchpad");
  await page.locator("#pr-pause").click();
  await expect(page.locator("#pr-saved")).toHaveText("Saved on this device");
  await page.reload();
  await expect(page.locator("#pr-pause")).toHaveText("Resume");
  await expect(page.locator("#pr-pad")).toHaveValue("Private scratchpad");
  await page.locator("#pr-pause").click();
  await screenshot("practice");
  await page.locator("#pr-finish").click();
  await page.locator("[name=outcome]").selectOption("failed");
  await page.locator("[name=mistake]").fill("Missed the boundary");
  await page.locator("[name=future]").fill("Prove the invariant");
  await page.locator(".pr-dialog summary").click();
  await page.locator("[name=minutes]").fill("18");
  await page.locator("[name=meaningful]").check();
  await page.getByRole("button", { name: "Save attempt" }).click();
  await expect(page.locator(".pr-entry")).toHaveCount(1);
  await expect(page.locator(".pr-summary")).toContainText("2026-04-02");
  await route("mistakes");
  await expect(page.locator("#main")).toContainText("Missed the boundary");
  await page.clock.setFixedTime(new Date("2026-04-02T04:30:00Z"));
  await route("revision");
  await page.locator(".queue-row a").first().click();
  await expect(page.locator("#main")).not.toContainText("Hidden invariant");
  await expect(page.locator("#main")).not.toContainText("Prove the invariant");
  await expect(page.locator("#pr-type")).toHaveValue("approach");
  await page.locator("#pr-type").selectOption("full");
  await page.locator("#pr-finish").click();
  await page.getByRole("button", { name: "Save attempt" }).click();
  await expect(page.locator(".pr-entry")).toHaveCount(2);
  await page.clock.setFixedTime(new Date("2026-04-09T04:30:00Z"));
  await route("pass2/synthetic");
  await page.locator("#pr-finish").click();
  await page.getByRole("button", { name: "Save attempt" }).click();
  await expect(page.locator(".pr-entry")).toHaveCount(3);
  await page.locator(".pr-evidence summary").click();
  await expect(page.locator(".pr-evidence dd").last()).toHaveText("Qualified");
  await route("planner");
  await expect(page.locator("#main")).toContainText("Pass 1 qualified");
  await screenshot("planner");
  await route("backup");
  const dl = page.waitForEvent("download");
  await page.locator("#json").click();
  const file = await dl;
  const backup = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(backup.attempts).toHaveLength(3);
  await page.locator("#file").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await expect(page.locator("#preview")).toContainText("3 matching attempts");
  await page.locator("#restore").click();
  await expect(page.locator("#main h1")).toHaveText("Today");
  await page.evaluate(() => navigator.serviceWorker.ready);
  expect(
    await page.evaluate(async () => (await caches.match("./"))?.redirected),
  ).toBe(false);
  await page.reload();
  await expect(page.locator("#main h1")).toHaveText("Today");
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#main h1")).toHaveText("Today");
  await route("blind/synthetic");
  await page.locator("#pr-finish").click();
  await page.getByRole("button", { name: "Save attempt" }).click();
  await expect(page.locator(".pr-entry")).toHaveCount(4);
  await context.setOffline(false);
  await page.reload();
  await expect(page.locator(".pr-entry")).toHaveCount(4);
  await page.setViewportSize({ width: 390, height: 844 });
  await route("today");
  await expect(page.locator("#main h1")).toHaveText("Today");
  await screenshot("mobile-today");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.locator("#menu").click();
  await page.locator('#sidebar a[href="#notebook"]').click();
  await expect(page.locator("#main")).toContainText("Pattern");
  expect(errors).toEqual([]);
});
test("manual problem and unavailable weekdays survive reload", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Sun", { exact: true }).uncheck();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await page.locator('#sidebar a[href="#problems"]').click();
  await page.locator("#pr-new").click();
  await page.locator("dialog [name=title]").fill("Personal practice");
  await page.getByRole("button", { name: "Save problem" }).click();
  await expect(page.locator("#main h1")).toHaveText("Personal practice");
  await page.reload();
  await expect(page.locator("#main h1")).toHaveText("Personal practice");
  await page.locator('#sidebar a[href="#settings"]').click();
  await expect(page.getByLabel("Sun", { exact: true })).not.toBeChecked();
});
test("A-to-Z marks, bulk updates and reviews persist", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-04-01T04:30:00Z"));
  await page.goto("/");
  await page.locator("#skip").click();
  await expect(page.locator("#main h1")).toHaveText("Today");
  await page.locator('#sidebar a[href="#a2z"]').click();
  await expect(page.locator(".az-row")).toHaveCount(453);
  await page.locator("#az-step").selectOption("3");
  await page.locator("#az-search").fill("Two Sum");
  const row = page.locator(".az-row").first();
  await expect(row.locator("a").first()).toHaveAttribute(
    "href",
    /takeuforward.org\/practice\/dsa\/two-sum\?/,
  );
  await row.locator("[data-mark]").click();
  await expect(page.locator("#az-progress")).toContainText("1 / 453");
  await row.locator("[data-queue]").click();
  await expect(row).toContainText("Review 2026-04-01");
  await page.reload();
  await page.locator("#az-filter").selectOption("marked");
  await expect(page.locator(".az-row")).toHaveCount(1);
  await page.locator("#az-filter").selectOption("due");
  await expect(page.locator(".az-row")).toHaveCount(1);
  await page.locator("[data-review]").click();
  await expect(page.locator("#pr-clock")).toBeVisible();
  await expect(page.locator("#main")).not.toContainText("Hashing");
  await page.locator('#sidebar a[href="#a2z"]').click();
  await page.locator("#az-filter").selectOption("marked");
  await page.locator("[data-mark]").click();
  await expect(page.locator("#az-progress")).toContainText("0 / 453");
  await page.locator("#az-filter").selectOption("all");
  await page.locator("#az-step").selectOption("2");
  await page.locator("#az-select").click();
  await page.locator("#az-mark").click();
  await expect(page.locator("#az-progress")).toContainText("7 / 453");
  await page.locator('#sidebar a.navlink[href="#today"]').click();
  await expect(page.locator(".metrics")).toContainText("0 days");
});
