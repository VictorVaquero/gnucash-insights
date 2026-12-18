import { expect, test } from "@playwright/test";
import { guestLogin } from "./helpers";

for (const path of ["register", "analysis"]) {
  test(`the ${path} filters open in a sheet, apply and close`, async ({ page }) => {
    await guestLogin(page);
    await page.goto(path);

    const button = page.getByRole("button", { name: /^(Filters|Filtros)/ });
    const sheet = page.getByRole("dialog", { name: /Filters|Filtros/ });
    await button.click();
    await sheet.getByRole("textbox", { name: /Filter value|Valor del filtro/ }).fill("a");
    await sheet.getByRole("button", { name: /^(Add filter|Añadir filtro)$/ }).click();
    await sheet.getByRole("button", { name: /Done|Listo/ }).click();

    await expect(sheet).toBeHidden();
    await expect(button).toHaveText(/\(1\)/);
    await expect(page.getByRole("list", { name: /Active filters|Filtros activos/ })).toBeVisible();
  });
}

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
