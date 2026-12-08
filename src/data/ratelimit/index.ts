import { serverEnv } from "@/lib/env";
import { createRateLimiter, type PostgresRateLimiter } from "./ratelimit-data";

export {
  BUCKET_RETENTION_MS,
  buildRateLimiter,
  createRateLimiter,
  windowStartFor,
} from "./ratelimit-data";
export type { PostgresRateLimiter } from "./ratelimit-data";

let shared: PostgresRateLimiter | undefined;
/** Process-wide instance using DATABASE_URL. */
export function getPostgresRateLimiter(): PostgresRateLimiter {
  shared ??= createRateLimiter({ connectionString: serverEnv().DATABASE_URL });
  return shared;
}
