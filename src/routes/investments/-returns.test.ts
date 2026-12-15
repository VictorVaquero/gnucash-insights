import { describe, expect, it } from "vitest";
import {
  annualizedReturn,
  heldDays,
  isCashName,
  isFixedPrice,
  mentions,
  spanDays,
} from "./-returns";

describe("cash and fixed prices", () => {
  it("tells cash by name and a fixed price by its history", () => {
    expect(isCashName("Cash")).toBe(true);
    expect(isCashName("Fondo X")).toBe(false);
    expect(isFixedPrice([{ date: "2024-01-01", value: 1 }])).toBe(true);
    expect(isFixedPrice([{ date: "2024-01-01", value: 12.3 }])).toBe(false);
    expect(isFixedPrice([])).toBe(false);
  });
});

describe("annualizedReturn", () => {
  it("annualises over the open period, not a full year", () => {
    const cf = [
      { date: "2024-01-01", amount: -100 },
      { date: "2024-07-01", amount: 110 },
    ];
    expect(spanDays(cf)).toBe(182);
    expect(annualizedReturn(cf)).toBeCloseTo(Math.pow(1.1, 365 / 182) - 1, 2);
  });
  it("skips spans of a few days", () => {
    expect(
      annualizedReturn([
        { date: "2024-01-01", amount: -100 },
        { date: "2024-01-05", amount: 110 },
      ]),
    ).toBeNull();
  });
  it("annualises longer ones", () => {
    const r = annualizedReturn([
      { date: "2022-01-01", amount: -100 },
      { date: "2024-01-01", amount: 121 },
    ]);
    expect(r).toBeCloseTo(0.1, 1);
  });
});

describe("heldDays", () => {
  const lots = [
    { date: "2024-01-01", quantity: 1, value: 10 },
    { date: "2024-03-01", quantity: -1, value: -11 },
  ];
  it("ends closed positions at the last lot", () => {
    expect(heldDays(lots, true, "2025-01-01")).toBe(60);
    expect(heldDays(lots, false, "2025-01-01")).toBe(366);
  });
});

describe("mentions", () => {
  it("matches the holding name as a whole word, ignoring case and accents", () => {
    expect(mentions("Intereses letras (Banco de España)", "Letras")).toBe(true);
    expect(mentions("Intereses Depósito", "Deposito")).toBe(true);
    expect(mentions("Intereses cuenta de ahorros", "Deposito")).toBe(false);
    expect(mentions("Deletras SL", "Letras")).toBe(false);
  });
});
