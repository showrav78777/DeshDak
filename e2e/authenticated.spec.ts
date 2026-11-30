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

test("printed identifiers and scan destinations work for real records", async ({ page }) => {
  test.skip(!process.env.E2E_ACCOUNT_REVIEW || !process.env.E2E_LAYOUT_PORTALS, "Requires isolated identifier fixtures.");
  test.setTimeout(100_000);
  const { orderId, orderNumber, foreignOrderNumber } = JSON.parse(process.env.E2E_ACCOUNT_REVIEW!);
  const { seller } = JSON.parse(process.env.E2E_LAYOUT_PORTALS!);
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [`/print/orders/${orderNumber}`, `/print/products/${seller.productCode}`]) {
      expect((await page.goto(path))?.status(), path).toBe(200);
      const sheet = page.locator(".identifier-print-sheet");
      const images = sheet.getByRole("img");
      await expect(images).toHaveCount(2);
      for (const image of await images.all()) {
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(1);
      await page.evaluate(() => { window.print = () => document.documentElement.setAttribute("data-test-print", "called"); });
      await page.getByRole("button", { name: "Print QR & barcode" }).click();
      await expect(page.locator("html")).toHaveAttribute("data-test-print", "called");
      await page.emulateMedia({ media: "print" });
      await expect(page.locator(".identifier-print-toolbar")).toBeHidden();
      await expect(sheet).toBeVisible();
      await page.emulateMedia({ media: "screen" });
    }
  }
  await page.goto(`/scan/orders/${orderNumber}`);
  await expect(page).toHaveURL(new RegExp(`/orders/${orderId}$`));
  await page.goto(`/scan/products/${seller.productCode}`);
  await expect(page).toHaveURL(new RegExp(`/products/${seller.productId}$`));
  for (const prefix of ["/scan/orders", "/print/orders"]) {
    expect((await page.goto(`${prefix}/${foreignOrderNumber}`))?.status()).toBe(404);
  }
});
