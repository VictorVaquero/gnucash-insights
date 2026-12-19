import { describe, expect, it } from "vitest";

import { breakdown } from "./breakdown";
import { comparableMonths, periodMonths, shiftPeriod } from "./periods";
import { squarify } from "./treemap";

describe("periods", () => {
  it("lists the months of a quarter and steps across years", () => {
    expect(periodMonths("2026-Q4")).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(shiftPeriod("2026-Q1", -1)).toBe("2025-Q4");
    expect(shiftPeriod("2026-01", -1)).toBe("2025-12");
  });

  it("compares an unfinished period with the same part of the one before", () => {
    expect(comparableMonths("2026", "2026-02", -1)).toEqual({
      months: ["2026-01", "2026-02"],
      other: ["2025-01", "2025-02"],
    });
  });
});

describe("breakdown", () => {
  const tx = (month: string, amount: number, categoryId: string) => ({
    date: `${month}-01`,
    month,
    amount,
    categoryId,
    categoryName: categoryId,
    accountId: categoryId,
    accountName: categoryId,
    description: "x",
  });

  it("totals a period by category with the change against another", () => {
    const { nodes, total } = breakdown(
      [tx("2026-01", 50, "a"), tx("2026-02", 75, "a"), tx("2026-02", 25, "b")],
      ["2026-02"],
      ["2026-01"],
    );
    expect(total).toBe(100);
    expect(nodes.map((n) => [n.key, n.share, n.changePct])).toEqual([
      ["a", 0.75, 50],
      ["b", 0.25, null],
    ]);
  });
});

describe("squarify", () => {
  it("fills the box with areas proportional to the values", () => {
    const rects = squarify([{ value: 6 }, { value: 3 }, { value: 1 }, { value: 0 }], 20, 10);
    expect(rects.map((r) => Math.round(r.width * r.height))).toEqual([120, 60, 20]);
    for (const r of rects) {
      expect(r.x + r.width).toBeLessThanOrEqual(20.001);
      expect(r.y + r.height).toBeLessThanOrEqual(10.001);
    }
  });
});
