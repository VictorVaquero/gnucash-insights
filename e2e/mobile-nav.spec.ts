import { expect, test } from "@playwright/test";
import { guestLogin } from "./helpers";

test("the header keeps the title and account button while scrolling", async ({ page }) => {
  await guestLogin(page);
  await page.goto("register");
  const header = page.getByRole("banner");
  await expect(header.getByRole("heading", { level: 1 })).toHaveText(/Register|Registro/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByTestId("register-list")).toBeVisible();
  await page.mouse.wheel(0, 2000);
  await expect(header.getByRole("button")).toBeInViewport();
});

test("the summary opens compact and a section opens on tap", async ({ page }) => {
  await guestLogin(page);
  const section = page.getByRole("button", { name: /Net worth forecast|Previsión de patrimonio/ });
  await expect(section).toHaveAttribute("aria-expanded", "false");
  const before = await page.locator(".recharts-wrapper").count();
  await section.click();
  await expect(section).toHaveAttribute("aria-expanded", "true");
  await expect.poll(() => page.locator(".recharts-wrapper").count()).toBeGreaterThan(before);
});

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

test("the investments growth chart has a height on phones", async ({ page }) => {
  await guestLogin(page);
  await page.goto("investments");
  await expect
    .poll(async () => (await page.locator(".recharts-surface").first().boundingBox())?.height ?? 0)
    .toBeGreaterThan(100);
});
