import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const requestFile = path.join(repoRoot, ".ui-review", "request.md");

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await expect(page.getByRole("button", { name: /UI Review/ })).toBeVisible();
});

async function openEditMode(page: import("@playwright/test").Page) {
  await page.keyboard.press("Alt+e");
  await expect(page.getByRole("button", { name: /Editing/ })).toBeVisible();
}

test("trial-edit copy, then send to AI saves the request file", async ({ page }) => {
  await openEditMode(page);
  await page.getByTestId("page-title").click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("A better heading");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("page-title")).toHaveText("A better heading");
  await expect(page.locator(".uir-panel")).toContainText("A better heading");

  await rm(requestFile, { force: true });
  await page.getByRole("button", { name: "Send to AI" }).click();
  await expect(page.locator(".uir-toast")).toContainText(".ui-review/request.md");
  const saved = await readFile(requestFile, "utf8");
  expect(saved).toContain("`A heading you can trial-edit` → `A better heading`");
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard).toContain("A better heading");
});

test("trial changes are re-applied after reload", async ({ page }) => {
  await openEditMode(page);
  await page.getByTestId("page-title").click();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Reloaded heading");
  await page.keyboard.press("Enter");
  await page.reload();
  await expect(page.getByTestId("page-title")).toHaveText("Reloaded heading", { timeout: 10_000 });
});

test("mixed-content element opens an instruction instead of editing", async ({ page }) => {
  await openEditMode(page);
  await page.getByTestId("mixed").click();
  const box = page.locator(".uir-note textarea");
  await expect(box).toBeVisible();
  await box.fill("Tighten this paragraph");
  await page.keyboard.press("Enter");
  await expect(page.locator(".uir-panel")).toContainText("Tighten this paragraph");
  // The child element must survive: no textContent flattening happened
  await expect(page.getByTestId("mixed").locator("strong")).toHaveText("emphasis");
});

test("clicking an SVG icon inside a link does not navigate in edit mode", async ({ page }) => {
  await openEditMode(page);
  await page.getByTestId("icon-link").locator("svg").click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".uir-note textarea")).toBeVisible();
});

test("style trial applies and is listed", async ({ page }) => {
  await openEditMode(page);
  await page.getByTestId("page-title").click({ modifiers: ["Alt"] });
  const sizeRow = page.locator(".uir-row", { hasText: "Size" });
  await sizeRow.locator("input").fill("40px");
  await expect(page.getByTestId("page-title")).toHaveCSS("font-size", "40px");
  await page.keyboard.press("Escape");
  await expect(page.locator(".uir-panel")).toContainText("font-size: 40px");
});

test("style editor footer stays inside a short viewport", async ({ page }) => {
  for (const height of [700, 500]) {
    await page.setViewportSize({ width: 1280, height });
    await openEditMode(page);
    await page
      .locator("li.item")
      .first()
      .click({ modifiers: ["Alt"] });
    const editor = page.locator(".uir-style");
    await expect(editor).toBeVisible();
    const box = await editor.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(1280);
    // 56px bottom clearance keeps the footer above the Next.js dev tools badge
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(height - 40);
    const sameClass = page.getByLabel(/All elements with the same class/);
    if (await sameClass.isChecked()) await sameClass.uncheck();
    await sameClass.check();
    await expect(sameClass).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(editor).toHaveCount(0);
    await page.keyboard.press("Alt+e");
  }
});

test("variant options switch in the panel and on the page", async ({ page }) => {
  await openEditMode(page);
  await expect(page.getByRole("button", { name: "Submit", exact: true })).toBeVisible();
  await page.locator(".uir-variant").getByRole("button", { name: "after" }).click();
  await expect(page.getByRole("button", { name: "Send it now" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Send it now" })).toBeVisible();
});

test("panel stays hidden without explicit enabled in automated browsers", async ({ page }) => {
  expect(await page.evaluate(() => navigator.webdriver)).toBe(true);
  await page.goto("/plain");
  await page.waitForTimeout(1000);
  await expect(page.locator(".uir-fab")).toHaveCount(0);
});
