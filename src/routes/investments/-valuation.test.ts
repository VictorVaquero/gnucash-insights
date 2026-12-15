import { describe, expect, it } from "vitest";

import { gainOverBook } from "./-valuation";

const fund = {
  id: "f",
  isDeposit: false,
  lots: [{ date: "2024-01-10", quantity: 10, value: 100 }],
  priceHistory: [
    { date: "2024-01-31", value: 11 },
    { date: "2024-02-29", value: 9 },
  ],
};

describe("gainOverBook", () => {
  it("uses the price known on the day", () => {
    expect(gainOverBook(fund, "2024-01-01")).toBe(0);
    expect(gainOverBook(fund, "2024-01-31")).toBe(10);
    expect(gainOverBook(fund, "2024-12-31")).toBe(-10);
  });

  it("cancels the leftover balance of a sold-out holding", () => {
    const sold = {
      ...fund,
      lots: [...fund.lots, { date: "2024-02-01", quantity: -10, value: -110 }],
    };
    // The ledger still carries -10, the holding is worth nothing.
    expect(gainOverBook(sold, "2024-12-31")).toBe(10);
  });
});
