import { describe, expect, it } from "vitest";
import {
  CART_MUTATION_RATE_LIMIT,
  CLIENT_IP_RATE_LIMIT,
  checkCartMutationRateLimit,
  checkClientIpRateLimit,
  type RateLimiter,
} from "./rate-limiter";

describe("cart rate limits", () => {
  it("uses the design defaults and namespaced keys", async () => {
    const calls: unknown[][] = [];
    const spy: RateLimiter = {
      check: async (...args) => {
        calls.push(args);
        return { allowed: true };
      },
    };
    await checkCartMutationRateLimit(spy, "c1");
    await checkClientIpRateLimit(spy, "h1");
    expect(calls).toEqual([
      ["cart:c1", 30, 60],
      ["ip:h1", 60, 60],
    ]);
    expect(CART_MUTATION_RATE_LIMIT.limit).toBe(30);
    expect(CLIENT_IP_RATE_LIMIT.limit).toBe(60);
  });

  it("fails closed when the limiter errors", async () => {
    const broken: RateLimiter = { check: () => Promise.reject(new Error("db down")) };
    expect(await checkCartMutationRateLimit(broken, "c1")).toEqual({ allowed: false });
    expect(await checkClientIpRateLimit(broken, "h1")).toEqual({ allowed: false });
  });

  it("denies once the limiter says so", async () => {
    const denying: RateLimiter = { check: async () => ({ allowed: false }) };
    expect((await checkCartMutationRateLimit(denying, "c1")).allowed).toBe(false);
  });
});
