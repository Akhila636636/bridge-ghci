import { expect, test } from "@playwright/test";
import { watchErrors } from "./helpers";

test("after one visit the chapter opens, answers and speaks without a connection", async ({ page, context }) => {
  await page.goto("/read/sound");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    // The last voice clip is kept once the whole chapter is.
    for (let i = 0; i < 100; i++) {
      const cache = await caches.open("chapters-v1");
      if ((await cache.keys()).filter((r) => r.url.endsWith(".mp3")).length >= 100) return;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error("clips were not kept");
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#p1")).toBeVisible();
  await page.getByRole("button", { name: "Ask a doubt" }).click();
  await page.getByLabel("Type your doubt").fill("sonar ela panichestundi");
  await page.keyboard.press("Enter");
  await expect(page.locator(".answer").or(page.getByText("Did you mean one of these?"))).toBeVisible();
  const clip = await page.evaluate(async () => (await fetch("/packs/sound/p1.mp3", { headers: { Range: "bytes=0-99" } })).status);
  expect(clip).toBe(206);
  await page.goto("/access/sound");
  await expect(page.getByRole("heading", { level: 1, name: "Sound" })).toBeVisible();
});

test("a very slow connection still opens the chapter", async ({ page }) => {
  await page.route("**/api/**", async (route) => {
    await new Promise((r) => setTimeout(r, 9000));
    await route.continue().catch(() => undefined);
  });
  await page.goto("/read/sound");
  await expect(page.locator("#p1")).toBeVisible({ timeout: 20_000 });
});

test("a broken server falls back to the bundled chapter", async ({ page }) => {
  await page.route("**/api/**", (route) => route.fulfill({ status: 500, contentType: "application/json", body: '{"detail":"down"}' }));
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Sound.*sections/ })).toBeVisible();
  await page.goto("/teacher");
  await expect(page.getByRole("alert")).toContainText("needs the Bridge server");
});

test("the plain-files copy works without any server", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("http://127.0.0.1:8101/read/sound");
  await expect(page.locator("#p1")).toBeVisible();
  await page.goto("http://127.0.0.1:8101/add");
  await expect(page.getByText("runs without its server")).toBeVisible();
  expect(errors.filter((e) => !/404|Failed to load/.test(e))).toEqual([]);
});
