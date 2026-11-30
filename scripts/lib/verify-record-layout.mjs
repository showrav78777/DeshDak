import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

export async function verifyRecordLayout(origin, path, { token, inspect } = {}) {
  const base = new URL(origin);
  if (base.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(base.hostname) ||
      !/^crossly_launch_verify_[a-f0-9]{16}$/.test(new URL(process.env.DATABASE_URL).searchParams.get("schema") ?? "")) {
    throw new Error("Record layout verification requires a disposable local environment.");
  }
  const browser = await chromium.launch();
  try {
    for (const width of [320, 1440]) {
      const context = await browser.newContext({ baseURL: base.origin, viewport: { width, height: 900 } });
      try {
        if (token) await context.addCookies([{ name: "crossly_session", value: token, url: base.origin }]);
        const page = await context.newPage();
        assert.equal((await page.goto(path))?.status(), 200);
        assert.equal(new URL(page.url()).pathname, new URL(path, base).pathname);
        await page.getByRole("heading", { level: 1 }).first().waitFor();
        if (inspect) await inspect(page);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${path} at ${width}px has horizontal overflow`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
