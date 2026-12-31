import { test, expect, type Page } from "@playwright/test";

async function start(page: Page) {
  const response = await page.request.post("/api/demos", { data: {} });
  await page.goto("/?candidate=k1&demo=" + (await response.json()).id);
  await expect(page.getByRole("heading", { name: "Lucia Ferro" })).toBeVisible();
}
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("a failed save preserves edits, retry reuses a key until the intent changes", async ({ page }) => {
  await start(page);
  const keys: string[] = [];
  await page.route("**/summary?*", async route => {
    keys.push(route.request().headers()["idempotency-key"]);
    if (keys.length === 1) return route.fulfill({ status: 503, json: {} });
    if (keys.length === 2) return route.fulfill({ status: 200, body: "<html>" });
    await route.continue();
  });
  await button(page, "Edit summary").click();
  const editor = page.getByRole("textbox");
  await editor.fill("First version");
  await button(page, "Save summary").click();
  await button(page, "Retry").click();
  await expect(button(page, "Retry")).toBeVisible();
  await expect(editor).toBeEnabled();
  await editor.fill("Revised version");
  await expect(button(page, "Retry")).toHaveCount(0);
  await button(page, "Save summary").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".summary p")).toHaveText("Revised version");
  expect(keys).toHaveLength(3);
  expect(keys[0]).toBe(keys[1]);
  expect(keys[2]).not.toBe(keys[0]);
});

test("stale editor compares saved text and keeps the local draft", async ({ page, browser }) => {
  await start(page);
  const other = await browser.newPage();
  try {
    await other.goto(page.url());
    await button(other, "Edit summary").click();
    await other.getByRole("textbox").fill("Omar draft");
    await button(page, "Edit summary").click();
    await page.getByRole("textbox").fill("Latest change");
    await button(page, "Save summary").click();
    await expect(page.getByText("Latest change")).toBeVisible();
    await button(other, "Save summary").click();
    await expect(other.getByText("Latest saved summary")).toBeVisible();
    await expect(button(other, "Save summary")).toBeDisabled();
    await button(other, "Keep my text for review").click();
    await expect(other.getByRole("textbox")).toHaveValue("Omar draft");
    await button(other, "Save summary").click();
    await expect(other.locator(".summary p")).toHaveText("Omar draft");
  } finally {
    await other.close();
  }
});

test("mobile keyboard focus, Escape, navigation, fresh demo and shared link", async ({ page, context, browserName }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await start(page);
  const edit = button(page, "Edit summary");
  await edit.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(edit).toBeFocused();
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), "width " + width).toBeLessThanOrEqual(width);
  }
  await page.getByRole("button", { name: /Ivan Marsh/ }).click();
  await expect(page.getByRole("heading", { name: "Ivan Marsh" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Lucia Ferro" })).toBeVisible();
  const original = page.url();
  await button(page, "Fresh demo").click();
  await button(page, "Start fresh demo").click();
  await expect(page).not.toHaveURL(original);
  if (browserName !== "chromium") return;
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await button(page, "Copy demo link").click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
});

test("late reads cannot replace the last selected candidate", async ({ page }) => {
  await start(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/candidates/k2?*", async route => {
    await gate;
    await route.continue();
  });
  const pending = page.waitForRequest("**/candidates/k2?*");
  await page.getByRole("button", { name: /Tomas Quill/ }).click();
  await pending;
  await page.getByRole("button", { name: /Ivan Marsh/ }).click();
  await expect(page.getByRole("heading", { name: "Ivan Marsh" })).toBeVisible();
  release();
  await expect(page.getByRole("heading", { name: "Ivan Marsh" })).toBeVisible();
});
