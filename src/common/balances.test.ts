import { describe, expect, it } from "vitest";

import { carryBalancesForward } from "./balances";

const row = (accountId: string, month: string, value: number) => ({
  accountId,
  date: `${month}-01`,
  dateLabel: month,
  value,
});

describe("carryBalancesForward", () => {
  it("keeps a quiet account's balance in later periods", () => {
    const result = carryBalancesForward([
      row("bank", "2026-10", 150),
      row("fund", "2026-08", 5000),
      row("bank", "2026-08", 100),
    ]);
    expect(result.filter((r) => r.date === "2026-10-01")).toEqual([
      row("fund", "2026-10", 5000),
      row("bank", "2026-10", 150),
    ]);
  });

  it("adds no rows before an account's first movement", () => {
    const result = carryBalancesForward([row("a", "2026-01", 1), row("b", "2026-02", 2)]);
    expect(result.filter((r) => r.date === "2026-01-01")).toEqual([row("a", "2026-01", 1)]);
  });
});
