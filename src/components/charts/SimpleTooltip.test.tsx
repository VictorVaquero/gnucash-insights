import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SimpleTooltip } from "./SimpleTooltip";

const payload = [
  { name: "Rate", value: 10, color: "green" },
  { name: "Average", value: 40, color: "blue" },
];

const order = (sorted?: boolean) => {
  const { container } = render(
    <SimpleTooltip active payload={payload} format={(v) => `${v}`} sorted={sorted} />,
  );
  const text = container.textContent ?? "";
  return text.indexOf("Rate") < text.indexOf("Average") ? "rate-first" : "average-first";
};

describe("SimpleTooltip", () => {
  it("lists the largest value first by default", () => {
    expect(order()).toBe("average-first");
  });

  it("keeps the series order when sorted is false", () => {
    expect(order(false)).toBe("rate-first");
  });
});
