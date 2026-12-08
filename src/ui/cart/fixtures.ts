import type { CartLineView, CartView } from "@/application/cart/views";
import type { CartActionResult } from "./types";

// Placeholder data for stories and tests only.
export const line: CartLineView = {
  variantId: "v1",
  productId: "p1",
  productName: "Sample candle",
  variantName: "Small",
  image: { mediaRef: "/seed/alpha.svg", alt: "Sample product view 1", width: 800, height: 800 },
  quantity: 2,
  unitPriceCents: 12500,
  lineSubtotalCents: 25000,
  availability: "IN_STOCK",
  unavailable: false,
  priceUpdated: false,
};

export const priceUpdatedLine: CartLineView = {
  ...line,
  variantId: "v2",
  variantName: "Medium",
  unitPriceCents: 19500,
  lineSubtotalCents: 19500,
  quantity: 1,
  priceUpdated: true,
};

export const unavailableLine: CartLineView = {
  ...line,
  variantId: "v3",
  variantName: "Large",
  availability: "OUT_OF_STOCK",
  unavailable: true,
  lineSubtotalCents: 0,
  quantity: 1,
};

export const cart: CartView = {
  lines: [line],
  subtotalCents: 25000,
  currency: "ZAR",
  lineCount: 1,
  itemCount: 2,
  anyUnavailable: false,
  anyPriceUpdated: false,
};

export const mixedCart: CartView = {
  lines: [line, priceUpdatedLine, unavailableLine],
  subtotalCents: 44500,
  currency: "ZAR",
  lineCount: 3,
  itemCount: 4,
  anyUnavailable: true,
  anyPriceUpdated: true,
};

export const emptyCart: CartView = {
  lines: [],
  subtotalCents: 0,
  currency: "ZAR",
  lineCount: 0,
  itemCount: 0,
  anyUnavailable: false,
  anyPriceUpdated: false,
};

export const okAction = async (): Promise<CartActionResult> => ({
  status: "success",
  message: "Done.",
});
export const failAction = async (): Promise<CartActionResult> => ({
  status: "error",
  message: "Something went wrong. Please try again.",
});
export const noopFormAction = () => {};
