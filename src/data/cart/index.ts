import { serverEnv } from "@/lib/env";
import { createCartData } from "./cart-data";
import type { CartData } from "./types";

export { buildCartData, createCartData } from "./cart-data";
export type * from "./types";
export { CART_TTL_DAYS, CART_TTL_MS } from "./types";

let shared: CartData | undefined;
/** Process-wide instance using DATABASE_URL. */
export function getCartData(): CartData {
  shared ??= createCartData({ connectionString: serverEnv().DATABASE_URL });
  return shared;
}
