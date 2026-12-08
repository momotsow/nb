// Postgres fixed-window rate limiter. Only this module touches Prisma for rate limit buckets.
// Raw SQL is parameterised via tagged templates; no string concatenation of input.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

export interface PostgresRateLimiter {
  /** Counts one hit for `key` in the current window. Rejects if the database errors. */
  check(key: string, limit: number, windowSec: number): Promise<{ allowed: boolean }>;
  /** Bounded delete of buckets whose window started before `before`. Returns rows deleted. */
  purgeOld(options?: { before?: Date; limit?: number }): Promise<number>;
}

/** Buckets older than this are never read again (the longest window in use is a minute). */
export const BUCKET_RETENTION_MS = 60 * 60 * 1000;
const DEFAULT_PURGE_LIMIT = 200;
const DEFAULT_PURGE_PROBABILITY = 0.02;

/** Start of the fixed window containing `nowMs`, truncated to a multiple of `windowSec`. */
export function windowStartFor(nowMs: number, windowSec: number): Date {
  const windowMs = windowSec * 1000;
  return new Date(Math.floor(nowMs / windowMs) * windowMs);
}

export function buildRateLimiter(
  db: PrismaClient,
  options: { now?: () => number; random?: () => number; purgeProbability?: number } = {},
): PostgresRateLimiter {
  const now = options.now ?? Date.now;
  const random = options.random ?? Math.random;
  const purgeProbability = options.purgeProbability ?? DEFAULT_PURGE_PROBABILITY;

  async function purgeOld({
    before = new Date(now() - BUCKET_RETENTION_MS),
    limit = DEFAULT_PURGE_LIMIT,
  }: { before?: Date; limit?: number } = {}): Promise<number> {
    return db.$executeRaw`
      DELETE FROM "RateLimitBucket"
      WHERE ("key", "windowStart") IN (
        SELECT "key", "windowStart" FROM "RateLimitBucket"
        WHERE "windowStart" < ${before}
        ORDER BY "windowStart" ASC LIMIT ${limit}
      )`;
  }

  return {
    purgeOld,

    async check(key, limit, windowSec) {
      if (!Number.isInteger(windowSec) || windowSec <= 0) throw new Error("INVALID_WINDOW");
      const windowStart = windowStartFor(now(), windowSec);
      const rows = await db.$queryRaw<{ count: number }[]>`
        INSERT INTO "RateLimitBucket"("key", "windowStart", "count")
        VALUES (${key}, ${windowStart}, 1)
        ON CONFLICT ("key", "windowStart")
        DO UPDATE SET "count" = "RateLimitBucket"."count" + 1
        RETURNING "count"`;
      const row = rows[0];
      if (!row) throw new Error("RATE_LIMIT_NO_ROW");

      // Opportunistic cleanup. Never lets a purge failure affect the decision.
      if (random() < purgeProbability) void purgeOld().catch(() => undefined);

      return { allowed: Number(row.count) <= limit };
    },
  };
}

export function createRateLimiter(options: { connectionString: string }): PostgresRateLimiter {
  const adapter = new PrismaPg({ connectionString: options.connectionString });
  return buildRateLimiter(new PrismaClient({ adapter }));
}
