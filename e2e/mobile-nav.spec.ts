import { expect, test } from "@playwright/test";
import { guestLogin } from "./helpers";

test("every page is reachable from the bottom bar", async ({ page }) => {
  await guestLogin(page);
  const bar = page.getByRole("navigation", { name: /Main|Principal/ });
  const more = bar.getByRole("button", { name: /More|Más/ });

  await bar.getByRole("link", { name: /Expenses|Gastos/ }).click();
  await expect(page).toHaveURL(/\/expenses/);

  for (const [name, url] of [
    [/Trips|Viajes/, /\/travels/],
    [/Investments|Inversiones/, /\/investments/],
    [/Analysis|Análisis/, /\/analysis/],
    [/Metadata|Metadatos/, /\/metadata/],
  ] as const) {
    await more.click();
    await page.getByRole("link", { name }).click();
    await expect(page).toHaveURL(url);
    await expect(more).toHaveAttribute("aria-expanded", "false");
  }
});
