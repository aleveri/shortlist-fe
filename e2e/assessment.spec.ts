import { test, expect, type Page } from "@playwright/test";

const opening = (page: Page, id: string) => page.locator('[data-opening="' + id + '"]');
async function demo(page: Page, id: string) {
  const response = await page.request.post("/api/demos", { data: {} });
  expect(response.status()).toBe(201);
  await page.goto("/?candidate=" + id + "&demo=" + (await response.json()).id);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}
const action = (page: Page, id: string, name: string) =>
  opening(page, id).getByRole("button", { name, exact: true });

test("1. Find Lucia and add a draft in at most three clicks", async ({ page }) => {
  await demo(page, "k2");
  await page.evaluate(() => {
    document.body.dataset.clicks = "0";
    document.addEventListener("click", () => {
      document.body.dataset.clicks = String(Number(document.body.dataset.clicks) + 1);
    });
  });
  const search = page.getByRole("searchbox");
  await search.click();
  await search.fill("Lucia");
  await page.getByRole("button", { name: /Lucia Ferro/ }).click();
  await action(page, "o1", "Add draft").click();
  await expect(opening(page, "o1")).toHaveAttribute("data-state", "draft");
  expect(Number(await page.locator("body").getAttribute("data-clicks"))).toBeLessThanOrEqual(3);
});

test("2. Tomas can add another job only for Dental", async ({ page }) => {
  await demo(page, "k2");
  await expect(action(page, "o2", "Add draft")).toBeEnabled();
  await expect(opening(page, "o3")).toContainText("Release from Example Dental");
  await expect(action(page, "o3", "Add draft")).toHaveCount(0);
  await action(page, "o2", "Add draft").click();
  await expect(opening(page, "o2")).toHaveAttribute("data-state", "draft");
});

test("3. Confirming withdrawal releases Tomas", async ({ page }) => {
  await demo(page, "k2");
  await action(page, "o1", "Withdraw").click();
  await page.getByRole("button", { name: "Withdraw presentation" }).click();
  await action(page, "o3", "Add draft").click();
  await expect(opening(page, "o3")).toHaveAttribute("data-state", "draft");
});

test("4. Naledi can draft and must save a summary to present", async ({ page }) => {
  await demo(page, "k3");
  await action(page, "o4", "Add draft").click();
  await action(page, "o4", "Add summary").click();
  await page.getByRole("textbox").fill("Cloud support specialist");
  await page.getByRole("button", { name: "Save summary" }).click();
  await action(page, "o4", "Present").click();
  await expect(opening(page, "o4")).toHaveAttribute("data-state", "presented");
});

test("5. Ivan sees the existing draft before adding", async ({ page }) => {
  await demo(page, "k4");
  await expect(opening(page, "o3")).toContainText("Already added");
  await expect(action(page, "o3", "Add draft")).toHaveCount(0);
});

test("6. Carla can reapply and keep her history", async ({ page }) => {
  await demo(page, "k5");
  await action(page, "o4", "Add draft").click();
  await expect(action(page, "o4", "Present")).toBeEnabled();
  await page.getByRole("button", { name: /Applications/ }).click();
  await expect(opening(page, "o4")).toHaveCount(2);
  await expect(page.locator('[data-state="withdrawn"]')).toHaveCount(1);
});

test("7. Closed Bookkeeper stays visible and disabled with a reservation", async ({ page }) => {
  await demo(page, "k2");
  await expect(opening(page, "o5")).toContainText("Bookkeeper");
  await expect(action(page, "o5", "Add draft")).toBeDisabled();
});

test("8. Two recruiters compete for Peter and exactly one client wins", async ({ page, browser }) => {
  await demo(page, "k6");
  const other = await browser.newPage();
  try {
    await other.goto(page.url());
    await other.getByLabel("Recruiter", { exact: true }).selectOption("r2");
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const actors = new Set<string>();
    for (const tab of [page, other]) {
      await tab.route("**/present?*", async route => {
        actors.add(route.request().postDataJSON().recruiterId);
        if (actors.size === 2) release();
        await gate;
        await route.continue();
      });
    }
    const responses = [page, other].map(tab => tab.waitForResponse(r => r.url().includes("/present?")));
    await Promise.all([action(page, "o1", "Present").click(), action(other, "o3", "Present").click()]);
    const replies = await Promise.all(responses);
    const loser = replies[0].status() === 409 ? page : other;
    expect(replies.map(r => r.status()).sort()).toEqual([200, 409]);
    await expect(loser.getByRole("alert")).toContainText(/Reserved for Example .*Withdraw .* to release Peter Vale/);
    for (const tab of [page, other]) {
      await expect(tab.locator('[data-state="presented"]')).toHaveCount(1);
      await expect(tab.locator('[data-state="draft"]')).toHaveCount(1);
    }
  } finally {
    await other.close();
  }
});

test("keyboard search, profile navigation and Escape close the summary editor", async ({ page }) => {
  await demo(page, "k1");
  await page.getByRole("searchbox").focus();
  await page.keyboard.type("Naledi");
  await expect(page.getByRole("button", { name: /Naledi Stone/ })).toBeVisible();
  await page.getByRole("button", { name: /Naledi Stone/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Naledi Stone" })).toBeVisible();
  await page.getByRole("button", { name: "Add summary" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Edit summary" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a small screen still shows the roster, blockers and add action", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await demo(page, "k2");
  await expect(page.getByRole("navigation", { name: "Candidates" })).toBeVisible();
  await expect(opening(page, "o3")).toContainText("Release from Example Dental");
  await expect(action(page, "o2", "Add draft")).toBeEnabled();
});
