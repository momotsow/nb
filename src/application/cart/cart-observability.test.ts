import { describe, expect, it } from "vitest";

import type { CartData } from "@/data/cart/types";
import { generateCartToken, hashCartToken } from "@/integrations/cart-token/token";
import { createErrorReporter } from "@/integrations/observability/error-reporter";
import type { ScrubbedReport } from "@/integrations/observability/scrubber";
import type { RateLimiter } from "@/integrations/ratelimit/rate-limiter";
import { createCartService } from "./cart-service";
import { isCartError } from "./errors";

// O-1, O-2: failures are reported with SafeContext only; no token, token hash or cart contents.

const TOKEN = generateCartToken();
const HASH = hashCartToken(TOKEN);
const SECRETS = [TOKEN, HASH, "variant-secret-123", "Secret Product Name"];

function setup(opts: { limiterThrows?: boolean; dataThrows?: boolean }) {
  const reports: ScrubbedReport[] = [];
  const reporter = createErrorReporter({ send: (r) => void reports.push(r) });
  // Errors deliberately embed token, hash and contents, as a driver error with bound params might.
  const leaky = () =>
    new Error(
      `query failed: token=${TOKEN} hash=${HASH} variant=variant-secret-123 name=Secret Product Name`,
    );
  const data = {
    findByTokenHash: async () => {
      if (opts.dataThrows) throw leaky();
      return { id: "c1", expiresAt: new Date("2030-01-01") };
    },
    listItems: async () => [],
    countItems: async () => 0,
  } as unknown as CartData;
  const rateLimiter: RateLimiter = {
    check: async () => {
      if (opts.limiterThrows) throw leaky();
      return { allowed: true };
    },
  };
  const service = createCartService({
    data,
    rateLimiter,
    reporter,
    catalogue: {
      getVariantsForCart: async () => [
        {
          variantId: "variant-secret-123",
          productId: "p",
          productName: "Secret Product Name",
          variantName: "v",
          priceCents: 1000,
          availability: "IN_STOCK",
          isPurchasable: true,
          hero: null,
        },
      ],
    },
  });
  return { service, reports };
}

const expectClean = (reports: ScrubbedReport[]) => {
  const dump = JSON.stringify(reports);
  for (const s of SECRETS) expect(dump).not.toContain(s);
};

describe("cart observability (O-1, O-2)", () => {
  it("reports an unexpected failure with op and code only, and no secrets", async () => {
    const { service, reports } = setup({ dataThrows: true });
    const err = await service
      .addItem(TOKEN, { variantId: "variant-secret-123", quantity: 1 })
      .catch((e: unknown) => e);
    expect(isCartError(err) && err.code).toBe("UNEXPECTED");
    expect(reports).toHaveLength(1);
    expect(reports[0]?.context).toEqual({ op: "cart.add", code: "UNEXPECTED" });
    expectClean(reports);
  });

  it("reports a rate limiter failure (still fail-closed) without secrets", async () => {
    const { service, reports } = setup({ limiterThrows: true });
    const err = await service
      .addItem(TOKEN, { variantId: "variant-secret-123", quantity: 1 })
      .catch((e: unknown) => e);
    expect(isCartError(err) && err.code).toBe("RATE_LIMITED");
    expect(reports[0]?.context).toEqual({ op: "cart.ratelimit", code: "RATE_LIMITED" });
    expectClean(reports);
  });

  it("does not report expected business errors", async () => {
    const { service, reports } = setup({});
    await service.addItem(TOKEN, { variantId: "x", quantity: 0 }).catch(() => undefined);
    expect(reports).toEqual([]);
  });
});
