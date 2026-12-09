import { test, expect } from "@playwright/test";

const legacyCartKey = "mmb_web_cart_v1";

test("cart empty state renders and links back to shopping", async ({ page }) => {
  await page.goto("/cart/");
  await expect(page.getByRole("heading", { name: "আপনার শপিং কার্ট" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "আপনার কার্ট এখনো খালি" })).toBeVisible();
  await expect(page.getByRole("link", { name: /পণ্য দেখতে যান/ })).toHaveAttribute("href", "/");
});

test("legacy cart data hydrates, quantity updates, and removal persists", async ({ page }) => {
  await page.addInitScript(({ storageKey }) => {
    window.localStorage.setItem(storageKey, JSON.stringify({
      "e2e-product||": {
        product: {
          id: "e2e-product",
          title: "E2E পরীক্ষার পণ্য",
          price: 250,
          old_price: null,
          image_url: null,
          stock: 5
        },
        qty: 1,
        size: "",
        color: ""
      }
    }));
  }, { storageKey: legacyCartKey });

  await page.goto("/cart/");
  await expect(page.getByText("E2E পরীক্ষার পণ্য")).toBeVisible();
  await expect(page.getByText("1টি পণ্য")).toBeVisible();

  await page.getByRole("button", { name: "পরিমাণ বাড়ান" }).click();
  await expect(page.getByText("2টি পণ্য")).toBeVisible();

  const savedAfterIncrement = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || "{}"), legacyCartKey);
  expect(savedAfterIncrement["e2e-product||"].qty).toBe(2);

  await page.getByRole("button", { name: "সরিয়ে ফেলুন" }).click();
  await expect(page.getByRole("heading", { name: "আপনার কার্ট এখনো খালি" })).toBeVisible();
  const savedAfterRemoval = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || "{}"), legacyCartKey);
  expect(Object.keys(savedAfterRemoval)).toHaveLength(0);
});

test("login screen switches to password recovery without submitting", async ({ page }) => {
  await page.goto("/login/");
  await expect(page.getByRole("heading", { name: "আপনার অ্যাকাউন্টে প্রবেশ করুন" })).toBeVisible();
  await page.getByRole("button", { name: "পাসওয়ার্ড ভুলে গেছেন?" }).click();
  await expect(page.getByRole("heading", { name: "পাসওয়ার্ড রিসেট করুন" })).toBeVisible();
  await expect(page.getByLabel("ইমেইল ঠিকানা")).toBeVisible();
  await expect(page.getByRole("button", { name: "রিসেট লিংক পাঠান" })).toBeVisible();
});

test("PWA manifest and service worker are served", async ({ page, request }) => {
  const manifestResponse = await request.get("/manifest.webmanifest");
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest = await manifestResponse.json();
  expect(manifest.name).toBe("MM BAZAAR");
  expect(manifest.icons.some((icon) => icon.sizes === "192x192")).toBeTruthy();

  const workerResponse = await request.get("/sw.js");
  expect(workerResponse.ok()).toBeTruthy();
  expect(await workerResponse.text()).toContain("addEventListener");
  await page.goto("/cart/");
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.getRegistrations().then((items) => items.length))).toBeGreaterThan(0);
});
