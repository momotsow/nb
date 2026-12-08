// Window maths run everywhere. The Postgres tests are opt-in: set TEST_DATABASE_URL with the
// cart_init migration applied (never reads DATABASE_URL). Rows use a unique key prefix.
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { buildRateLimiter, windowStartFor, type PostgresRateLimiter } from "./ratelimit-data";

describe("windowStartFor", () => {
  it("truncates to the window and rolls over at the boundary", () => {
    expect(windowStartFor(59_999, 60).getTime()).toBe(0);
    expect(windowStartFor(60_000, 60).getTime()).toBe(60_000);
    expect(windowStartFor(125_000, 60).getTime()).toBe(120_000);
  });
});

const url = process.env.TEST_DATABASE_URL;
const P = `t${Date.now().toString(36)}:`;

describe.skipIf(!url)("postgres rate limiter", { timeout: 30_000 }, () => {
  let db: PrismaClient;
  let t = 1_700_000_000_000;
  let limiter: PostgresRateLimiter;

  beforeAll(() => {
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url! }) });
    limiter = buildRateLimiter(db, { now: () => t, purgeProbability: 0 });
  });
  afterAll(async () => {
    await db.rateLimitBucket.deleteMany({ where: { key: { startsWith: P } } });
    await db.$disconnect();
  });

  it("enforces the limit within a window and rolls over to the next", async () => {
    const key = `${P}a`;
    expect((await limiter.check(key, 2, 60)).allowed).toBe(true);
    expect((await limiter.check(key, 2, 60)).allowed).toBe(true);
    expect((await limiter.check(key, 2, 60)).allowed).toBe(false);
    expect((await limiter.check(`${P}other`, 2, 60)).allowed).toBe(true);
    t += 61_000;
    expect((await limiter.check(key, 2, 60)).allowed).toBe(true);
  });

  it("counts concurrent hits atomically", async () => {
    const key = `${P}c`;
    const results = await Promise.all(Array.from({ length: 10 }, () => limiter.check(key, 4, 60)));
    expect(results.filter((r) => r.allowed)).toHaveLength(4);
  });

  it("purges old buckets only", async () => {
    const key = `${P}p`;
    await limiter.check(key, 5, 60);
    const before = new Date(t + 10 * 60_000);
    expect(await limiter.purgeOld({ before: new Date(t - 3_600_000) })).toBeGreaterThanOrEqual(0);
    expect(await db.rateLimitBucket.count({ where: { key } })).toBe(1);
    await limiter.purgeOld({ before, limit: 10_000 });
    expect(await db.rateLimitBucket.count({ where: { key } })).toBe(0);
  });
});
