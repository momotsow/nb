/**
 * Shared rate limiter contract (Spec 3 design section 7, D-07).
 * The production adapter is Postgres-backed (src/data/ratelimit).
 */
export interface RateLimiter {
  check(key: string, limit: number, windowSec: number): Promise<{ allowed: boolean }>;
}

export const SEARCH_RATE_LIMIT = { limit: 30, windowSec: 60 } as const;
/** Cart mutation defaults (Spec 3 design section 7). */
export const CART_MUTATION_RATE_LIMIT = { limit: 30, windowSec: 60 } as const;
export const CLIENT_IP_RATE_LIMIT = { limit: 60, windowSec: 60 } as const;

/**
 * Fail-closed wrapper: if the limiter errors, the request is refused
 * (surfaced to callers as RATE_LIMITED) rather than skipping protection.
 */
export async function checkFailClosed(
  limiter: RateLimiter,
  key: string,
  limit: number,
  windowSec: number,
): Promise<{ allowed: boolean }> {
  try {
    return await limiter.check(key, limit, windowSec);
  } catch {
    return { allowed: false };
  }
}

export const checkCartMutationRateLimit = (limiter: RateLimiter, cartKey: string) =>
  checkFailClosed(
    limiter,
    `cart:${cartKey}`,
    CART_MUTATION_RATE_LIMIT.limit,
    CART_MUTATION_RATE_LIMIT.windowSec,
  );

export const checkClientIpRateLimit = (limiter: RateLimiter, ipHash: string) =>
  checkFailClosed(
    limiter,
    `ip:${ipHash}`,
    CLIENT_IP_RATE_LIMIT.limit,
    CLIENT_IP_RATE_LIMIT.windowSec,
  );

/**
 * Applies the search limit. Fails closed: if the limiter throws, the search is refused.
 */
export async function checkSearchRateLimit(
  limiter: RateLimiter,
  clientKey: string,
): Promise<{ allowed: boolean }> {
  return checkFailClosed(
    limiter,
    `search:${clientKey}`,
    SEARCH_RATE_LIMIT.limit,
    SEARCH_RATE_LIMIT.windowSec,
  );
}
