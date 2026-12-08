import { describe, expect, it } from "vitest";
import { cents } from "../money/money";
import { addQuantity, cartSubtotal, detectPriceChange, lineSubtotal, parseQuantity } from "./cart";

describe("parseQuantity", () => {
  it.each([1, 2, 50, 99])("accepts %s", (n) => {
    expect(parseQuantity(n)).toEqual({ ok: true, value: n });
  });

  it.each([0, -1, -100])("rejects %s as TOO_LOW", (n) => {
    expect(parseQuantity(n)).toEqual({ ok: false, error: "TOO_LOW" });
  });

  it.each([100, 1000])("rejects %s as TOO_HIGH", (n) => {
    expect(parseQuantity(n)).toEqual({ ok: false, error: "TOO_HIGH" });
  });

  it.each([1.5, Number.NaN, Infinity, "2", null, undefined, {}])(
    "rejects %s as NOT_INTEGER",
    (n) => {
      expect(parseQuantity(n)).toEqual({ ok: false, error: "NOT_INTEGER" });
    },
  );
});

describe("addQuantity", () => {
  it("adds below the cap without clamping", () => {
    expect(addQuantity(1, 2)).toEqual({ quantity: 3, clamped: false });
    expect(addQuantity(98, 1)).toEqual({ quantity: 99, clamped: false });
  });

  it("clamps to 99 and flags it", () => {
    expect(addQuantity(99, 1)).toEqual({ quantity: 99, clamped: true });
    expect(addQuantity(90, 50)).toEqual({ quantity: 99, clamped: true });
  });
});

describe("subtotals", () => {
  it("computes line subtotal in integer cents", () => {
    expect(lineSubtotal(cents(19999), 3)).toBe(59997);
    expect(lineSubtotal(cents(19999), 99)).toBe(1979901);
  });

  it("sums lines and returns zero for an empty cart", () => {
    expect(cartSubtotal([])).toBe(0);
    expect(
      cartSubtotal([
        { unit: cents(1000), qty: 2 },
        { unit: cents(550), qty: 1 },
      ]),
    ).toBe(2550);
  });
});

describe("detectPriceChange", () => {
  it("is false when equal and true on any difference", () => {
    expect(detectPriceChange(cents(100), cents(100))).toBe(false);
    expect(detectPriceChange(cents(100), cents(120))).toBe(true);
    expect(detectPriceChange(cents(120), cents(100))).toBe(true);
  });
});
