import { describe, expect, it } from "vitest";

import { cartCookieOptions, CART_COOKIE_NAME } from "./cookie";
import { cartTokenSchema, generateCartToken, hashCartToken, parseCartToken } from "./token";

describe("cart token", () => {
  it("generates 43-char base64url tokens with high entropy", () => {
    const tokens = new Set(Array.from({ length: 200 }, generateCartToken));
    expect(tokens.size).toBe(200);
    for (const t of tokens) {
      expect(t).toHaveLength(43);
      expect(cartTokenSchema.safeParse(t).success).toBe(true);
    }
  });

  it("rejects malformed tokens", () => {
    for (const bad of [
      "",
      "short",
      "a".repeat(42),
      "a".repeat(44),
      "a".repeat(42) + "=",
      "a".repeat(42) + "+",
    ]) {
      expect(parseCartToken(bad)).toBeNull();
      expect(() => hashCartToken(bad)).toThrow();
    }
    expect(parseCartToken(undefined)).toBeNull();
  });

  it("hashes deterministically to 64 hex chars and differs per token", () => {
    const a = generateCartToken();
    const b = generateCartToken();
    expect(hashCartToken(a)).toBe(hashCartToken(a));
    expect(hashCartToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashCartToken(a)).not.toBe(hashCartToken(b));
    expect(hashCartToken(a)).not.toBe(a);
  });
});

describe("cart cookie options", () => {
  it("matches the spec", () => {
    expect(CART_COOKIE_NAME).toBe("nb_cart");
    expect(cartCookieOptions("production")).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 2592000,
    });
    expect(cartCookieOptions("development").secure).toBe(false);
  });
});
