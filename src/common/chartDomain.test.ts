import { describe, expect, it } from "vitest";

import { outlierDomain } from "./chartDomain";

describe("outlierDomain", () => {
  const usual = Array.from({ length: 40 }, (_, i) => 20 + i);

  it("leaves ordinary data alone", () => {
    expect(outlierDomain(usual)).toEqual([0, "auto"]);
  });

  it("caps a single extreme value", () => {
    const [min, max] = outlierDomain([...usual, -13500]);
    expect(min).toBeGreaterThan(-100);
    expect(max).toBe("auto");
    expect(outlierDomain([...usual, 9000])[1]).toBeLessThan(100);
  });
});
