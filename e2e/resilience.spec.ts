import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", entry => {
    if (entry.type() === "error" && entry.text().includes("workspace_render_failed")) errors.push(entry.text());
  });
  page.once("crash", () => errors.push("Browser crashed"));
  failures.set(page, errors);
});
const failures = new WeakMap<Page, string[]>();
test.afterEach(async ({ page }) => {
  expect(failures.get(page)).toEqual([]);
  await expect(page.getByText("Shortlist could not display", { exact: false })).toHaveCount(0);
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function start(page: Page, candidate = "k1") {
  const response = await page.request.post("/api/demos", { data: {} });
  expect(response.status()).toBe(201);
  const { id } = await response.json();
  await page.goto("/?candidate=" + candidate + "&demo=" + id);
  await expect(page.locator("h1")).toBeVisible();
  return id;
}

test("keyboard and screen reader checks on profile and editor", async ({ page }) => {
  await start(page, "k2");
  for (const editor of [false, true]) {
    if (editor) await button(page, "Edit summary").click();
    const scan = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(scan.violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
  }
});

test("an acknowledged retry reflects a subsequent withdrawal", async ({ page }) => {
  const demo = await start(page);
  await page.route("**/applications?*", async route => {
    const response = await route.fetch();
    const { applicationId } = await response.json();
    const removed = await page.request.post("/api/candidates/k1/applications/" + applicationId + "/withdraw?demo=" + demo,
      { headers: { "Idempotency-Key": crypto.randomUUID() }, data: { recruiterId: "r2", expectedStatus: "draft" } });
    expect(removed.status()).toBe(200);
    await route.abort();
  }, { times: 1 });
  const job = page.locator('[data-opening="o1"]');
  await job.getByText("Add draft").click();
  await button(page, "Retry").click();
  await expect(page.locator(".notice")).toContainText("later withdrawn by Omar");
  await expect(job.getByText("Add draft")).toBeEnabled();
});

test("a draft survives browser history and reload and stays private to the selected recruiter", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: /Ivan Marsh/ }).click();
  await expect(page.locator("h1")).toHaveText("Ivan Marsh");
  await button(page, "Edit summary").click();
  const text = page.getByRole("textbox");
  await text.fill("Pending edits");
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("Lucia Ferro");
  await page.goForward();
  await expect(page.locator("h1")).toHaveText("Ivan Marsh");
  await page.reload();
  await page.getByLabel("Recruiter", { exact: true }).selectOption("r2");
  await button(page, "Edit summary").click();
  await expect(text).not.toHaveValue("Pending edits");
  await button(page, "Cancel").click();
  await page.getByLabel("Recruiter", { exact: true }).selectOption("r1");
  await button(page, "Edit summary").click();
  await expect(text).toHaveValue("Pending edits");
  page.once("dialog", dialog => dialog.dismiss());
  await button(page, "Cancel").click();
  await expect(text).toHaveValue("Pending edits");
  page.once("dialog", dialog => dialog.accept());
  await button(page, "Cancel").click();
  await button(page, "Edit summary").click();
  await expect(text).not.toHaveValue("Pending edits");
});

test("all blockers and actions are available together", async ({ page }) => {
  await start(page, "k6");
  await page.locator('[data-opening="o1"]').getByText("Present", { exact: true }).click();
  await expect(page.getByRole("note")).toBeVisible();
  await button(page, "Edit summary").click();
  await page.getByRole("textbox").fill("");
  await button(page, "Save summary").click();
  const row = page.locator('[data-opening="o3"]');
  await expect(row.getByText("View reservation")).toBeEnabled();
  await expect(row.getByText("Add summary", { exact: true })).toBeEnabled();
  await expect(row).toContainText("Release from Example Dental");
  await expect(row).toContainText("Add a summary before presenting");
});

test("visible profiles refresh remote edits without overwriting local input", async ({ page }) => {
  await page.clock.install();
  const demo = await start(page);
  await button(page, "Edit summary").click();
  await page.getByRole("textbox").fill("Mine");
  const url = "/api/candidates/k1";
  const { summaryTag } = await (await page.request.get(url + "?demo=" + demo)).json();
  const saved = await page.request.put(url + "/summary?demo=" + demo, {
    headers: { "Idempotency-Key": crypto.randomUUID(), "If-Match": JSON.stringify(summaryTag) },
    data: { summary: "Remote edit", recruiterId: "r2" },
  });
  expect(saved.status()).toBe(200);
  await page.clock.fastForward(16000);
  await expect(page.locator(".comparison")).toContainText("Remote edit");
  await expect(page.getByRole("textbox")).toHaveValue("Mine");
  await expect(button(page, "Save summary")).toBeDisabled();
});

test("lost summary, presentation and withdrawal responses replay the exact command", async ({ page }) => {
  await start(page);
  const job = page.locator('[data-opening="o1"]');
  async function loseReply(action: string, trigger: () => Promise<void>, confirmation: string) {
    const requests: string[] = [];
    await page.route("**/" + action + "?*", async route => {
      const req = route.request();
      requests.push(JSON.stringify([req.headers()["idempotency-key"], req.headers()["if-match"], req.postData()]));
      if (requests.length === 1) {
        expect((await route.fetch()).status()).toBe(200);
        await route.abort();
      } else {
        await route.continue();
      }
    }, { times: 2 });
    await trigger();
    await button(page, "Retry").click();
    await expect(page.locator(".notice")).toContainText(confirmation);
    expect(requests).toHaveLength(2);
    expect(requests[1]).toBe(requests[0]);
  }
  await button(page, "Edit summary").click();
  await page.getByRole("textbox").fill("Experienced team lead");
  await loseReply("summary", () => button(page, "Save summary").click(), "Summary saved");
  await job.getByText("Add draft").click();
  await loseReply("present", () => job.getByText("Present", { exact: true }).click(), "Presented to");
  await job.getByText("Withdraw", { exact: true }).click();
  await loseReply("withdraw", () => button(page, "Withdraw presentation").click(), "Withdrawn from");
  await expect(job.getByText("Add draft")).toBeEnabled();
});

test("a failed refresh after a confirmed write retries only the read", async ({ page }) => {
  await start(page);
  let writes = 0;
  let fail = true;
  await page.route("**/applications?*", async route => {
    writes++;
    await route.continue();
  });
  await page.route("**/candidates/k1?*", async route => {
    if (writes && fail) await route.abort();
    else await route.continue();
  });
  const job = page.locator('[data-opening="o1"]');
  await job.getByText("Add draft").click();
  await expect(page.locator(".notice")).toContainText("Change confirmed");
  await expect(job.getByText("Add draft")).toBeDisabled();
  fail = false;
  await button(page, "Retry").click();
  await expect(job.getByText("Present", { exact: true })).toBeEnabled();
  expect(writes).toBe(1);
});
