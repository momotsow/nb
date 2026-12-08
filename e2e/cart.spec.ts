import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Deterministic: relies on the seeded placeholder catalogue (prisma/seed-data.ts) and the stub
// availability fixtures (alpha-1 IN_STOCK). Run `npm run db:seed` first. Each test gets a fresh
// browser context, so each starts with no cart cookie.
// Must match the second webServer in playwright.config.ts (stub availability forced to fail).
const FAIL_CLOSED_URL = "http://127.0.0.1:3101";

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
}

// Cart mutations are several sequential DB round trips (resolve cart, upsert, re-read view). Against
// a remote dev database that can take several seconds, so outcome assertions get a wider window.
const ACTION = { timeout: 30_000 };

async function addSampleCandle(page: Page) {
  await page.goto("/products/seed-sample-candle");
  await expect(page.getByRole("heading", { level: 1, name: "Sample Candle" })).toBeVisible();
  const add = page.getByRole("button", { name: "Add to cart" });
  await expect(add).toBeEnabled();
  await add.click();
  await expect(page.getByText("Added to your cart.").first()).toBeAttached(ACTION);
}

test.describe("cart journey (seeded data, stub availability)", () => {
  test.describe.configure({ timeout: 120_000 });

  test("add → cart → update quantity → remove", async ({ page }) => {
    await addSampleCandle(page);

    await page.goto("/cart");
    await expect(page.getByRole("heading", { level: 1, name: "Your cart" })).toBeVisible();
    const line = page.getByRole("listitem").filter({ hasText: "Sample Candle" });
    await expect(line).toBeVisible(ACTION);
    await expect(line.getByText("Small", { exact: true })).toBeVisible();
    await expect(line.getByLabel(/^Quantity/)).toHaveValue("1");
    await expect(page.getByText(/111[.,]11/).first()).toBeVisible();
    await expectNoAxeViolations(page);

    // Update quantity to 2: the subtotal follows the server's authoritative view.
    await line.getByLabel(/^Quantity/).fill("2");
    await line.getByRole("button", { name: /^Update quantity/ }).click();
    await expect(page.getByText("Quantity updated.").first()).toBeAttached(ACTION);
    await expect(line.getByLabel(/^Quantity/)).toHaveValue("2");
    await expect(page.getByText(/222[.,]22/).first()).toBeVisible();

    // Remove the line: the empty state returns.
    await line.getByRole("button", { name: /^Remove/ }).click();
    await expect(page.getByText("Your cart is empty").first()).toBeVisible(ACTION);
    await expect(page.getByRole("link", { name: "Continue shopping" })).toBeVisible();
  });

  test("guest cart persists across navigation and reload", async ({ page }) => {
    await addSampleCandle(page);

    // Navigate elsewhere and back through the header link.
    await page.goto("/shop");
    const badge = page.getByRole("link", { name: "Cart, 1 item" }).first();
    await expect(badge).toBeVisible(ACTION);
    await badge.click();
    await expect(page).toHaveURL(/\/cart$/);
    const line = page.getByRole("listitem").filter({ hasText: "Sample Candle" });
    await expect(line).toBeVisible(ACTION);

    // Reload keeps the same cart via the cookie.
    await page.reload();
    await expect(line).toBeVisible(ACTION);
    await expect(line.getByLabel(/^Quantity/)).toHaveValue("1");

    // A second add of the same variant merges into one line.
    await addSampleCandle(page);
    await page.goto("/cart");
    await expect(line).toBeVisible(ACTION);
    await expect(page.getByRole("listitem").filter({ hasText: "Sample Candle" })).toHaveCount(1);
    await expect(
      page
        .getByRole("listitem")
        .filter({ hasText: "Sample Candle" })
        .getByLabel(/^Quantity/),
    ).toHaveValue("2");
  });

  test("an item that becomes unavailable is kept and flagged", async ({ page }) => {
    await addSampleCandle(page);

    // The fail-closed server shares the database and the host-scoped cookie, and reports every
    // variant as out of stock, so the same cart is shown with its line flagged unavailable.
    await page.goto(`${FAIL_CLOSED_URL}/cart`);
    const line = page.getByRole("listitem").filter({ hasText: "Sample Candle" });
    await expect(line).toBeVisible(ACTION);
    await expect(line.getByText("No longer available")).toBeVisible();
    await expect(
      page.getByText("Unavailable items are not included in the subtotal."),
    ).toBeVisible();
    // Quantity editing is withdrawn, but removal stays possible.
    await expect(line.getByLabel(/^Quantity/)).toHaveCount(0);
    await expectNoAxeViolations(page);

    await line.getByRole("button", { name: /^Remove/ }).click();
    await expect(page.getByText("Your cart is empty").first()).toBeVisible(ACTION);
  });

  test("an empty cart renders the empty state and is not indexable", async ({ page }) => {
    await page.goto("/cart");
    await expect(page.getByText("Your cart is empty").first()).toBeVisible(ACTION);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expectNoAxeViolations(page);
  });
});
