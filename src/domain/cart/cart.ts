// Cart rules. Pure domain module: no framework, Prisma or provider imports.
import { cents, mul, sum, type Cents } from "../money/money";

export const MIN_QTY = 1;
export const MAX_QTY = 99;

export type Result<T, E> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

export type QuantityError = "NOT_INTEGER" | "TOO_LOW" | "TOO_HIGH";

/** Valid quantity is an integer 1..99. Zero and below is TOO_LOW. */
export function parseQuantity(n: unknown): Result<number, QuantityError> {
  if (typeof n !== "number" || !Number.isSafeInteger(n)) {
    return { ok: false, error: "NOT_INTEGER" };
  }
  if (n < MIN_QTY) return { ok: false, error: "TOO_LOW" };
  if (n > MAX_QTY) return { ok: false, error: "TOO_HIGH" };
  return { ok: true, value: n };
}

/** Re-adding increments and clamps to the cap. `clamped` drives the non-blocking notice. */
export function addQuantity(existing: number, add: number): { quantity: number; clamped: boolean } {
  const total = existing + add;
  return total > MAX_QTY
    ? { quantity: MAX_QTY, clamped: true }
    : { quantity: total, clamped: false };
}

export function lineSubtotal(unit: Cents, qty: number): Cents {
  return mul(unit, qty);
}

export function cartSubtotal(lines: readonly { unit: Cents; qty: number }[]): Cents {
  return lines.length === 0 ? cents(0) : sum(lines.map((l) => lineSubtotal(l.unit, l.qty)));
}

/** True when the current catalogue price differs from the price the shopper last saw. */
export function detectPriceChange(lastSeen: Cents, current: Cents): boolean {
  return lastSeen !== current;
}
