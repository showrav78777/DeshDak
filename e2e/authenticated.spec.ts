import { test, expect } from "./fixtures";

test("saved customer session opens profile without signing in again", async ({ page }) => {
  test.skip(!process.env.E2E_CUSTOMER_EMAIL, "Dedicated customer credentials not supplied.");
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/profile(?:\?|$)/);
  await expect(page.getByRole("main")).toBeVisible();
});

test("signed-in layout sweep: customer account", async ({ page }) => {
  test.skip(!process.env.E2E_CUSTOMER_EMAIL, "Requires a disposable customer fixture.");
  test.setTimeout(150_000);
  const paths = ["/dashboard", "/profile", "/orders", "/wallet", "/wishlist", "/notifications", "/security/sessions"];
  const orderId = JSON.parse(process.env.E2E_ACCOUNT_REVIEW || "{}").orderId;
  if (orderId) paths.push(`/orders/${orderId}`);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of paths) {
      const result = await page.goto(path);
      expect.soft(result?.status(), path).toBe(200);
      expect.soft(new URL(page.url()).pathname, path).toBe(path);
      await expect.soft(page.locator("main").first(), path).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect.soft(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(1);
    }
  }
});
