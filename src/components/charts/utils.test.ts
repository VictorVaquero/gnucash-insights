import { describe, expect, it } from "vitest";

import { constructCategoryColors } from "./utils";

describe("constructCategoryColors", () => {
  it("gives each category the colour at its position, repeating when they run out", () => {
    const colors = constructCategoryColors(["Salary", "Interest", "Other"], ["blue", "amber"]);
    expect([...colors.values()]).toEqual(["blue", "amber", "blue"]);
  });
});
