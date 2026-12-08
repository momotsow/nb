import { getPostgresRateLimiter } from "@/data/ratelimit";
import { createInMemoryDevRateLimiter } from "./in-memory-dev";
import type { RateLimiter } from "./rate-limiter";

let registered: RateLimiter | undefined;
let devInstance: RateLimiter | undefined;
let postgresInstance: RateLimiter | undefined;

/** Overrides the default limiter (tests, or an alternative store). */
export function registerRateLimiter(limiter: RateLimiter): void {
  registered = limiter;
}

export function resetRateLimiterForTests(): void {
  registered = undefined;
  devInstance = undefined;
  postgresInstance = undefined;
}

/**
 * A registered limiter wins. In production the Postgres-backed limiter is used (D-07).
 * Elsewhere the Postgres limiter is used when `RATE_LIMIT_STORE=postgres`, otherwise the
 * in-memory dev placeholder.
 */
export function getRateLimiter(appEnv: string | undefined = process.env.APP_ENV): RateLimiter {
  if (registered) return registered;
  if (appEnv === "production" || process.env.RATE_LIMIT_STORE === "postgres") {
    postgresInstance ??= getPostgresRateLimiter();
    return postgresInstance;
  }
  devInstance ??= createInMemoryDevRateLimiter({ appEnv });
  return devInstance;
}
