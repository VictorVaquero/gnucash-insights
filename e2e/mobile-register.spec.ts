import { expect, test } from "@playwright/test";
import { guestLogin } from "./helpers";

test("the register shows amounts without sideways scrolling and opens an entry", async ({
  page,
}) => {
  await guestLogin(page);
  await page.goto("register");

  const list = page.getByTestId("register-list");
  const amount = list.getByTestId("register-amount").first();
  await expect(amount).toBeAttached();
  await amount.scrollIntoViewIfNeeded();
  const box = await amount.boundingBox();
  expect(box && box.x + box.width).toBeLessThanOrEqual(375);

  const entry = list.locator("button[data-split]").first();
  await entry.click();
  await expect(entry).toHaveAttribute("aria-expanded", "true");

  // The list scrolls with the page and keeps drawing rows further down.
  const first = await entry.getAttribute("data-split");
  await page.mouse.wheel(0, 6000);
  await expect(list.locator(`button[data-split="${first}"]`)).toHaveCount(0);
  await expect(list.locator("button[data-split]").first()).toBeVisible();
});
