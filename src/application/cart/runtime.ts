// Composition root for the cart. Routes import this instead of the data layer or adapters.
// Uses the live catalogue (fresh availability) and the configured rate limiter.
import { getCartData } from "@/data/cart";
import { getRateLimiter } from "@/integrations/ratelimit/config";
import { createErrorReporter } from "@/integrations/observability/error-reporter";
import { liveCatalogue } from "../catalogue/runtime";
import { createCartService, type CartService } from "./cart-service";

const reporter = createErrorReporter();
let service: CartService | undefined;

export async function cartService(): Promise<CartService> {
  if (service) return service;
  const catalogue = await liveCatalogue();
  service = createCartService({
    data: getCartData(),
    catalogue,
    rateLimiter: getRateLimiter(),
    reporter,
  });
  return service;
}
