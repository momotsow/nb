// Typed cart errors. Messages are customer-safe and never carry internals, tokens or contents.

export const CART_ERROR_CODES = [
  "INVALID_INPUT",
  "VARIANT_NOT_FOUND",
  "NOT_PURCHASABLE",
  "CART_NOT_FOUND",
  "LINE_NOT_FOUND",
  "RATE_LIMITED",
  "UNEXPECTED",
] as const;

export type CartErrorCode = (typeof CART_ERROR_CODES)[number];

export const CART_ERROR_MESSAGES: Readonly<Record<CartErrorCode, string>> = {
  INVALID_INPUT: "Please choose a quantity between 1 and 99.",
  VARIANT_NOT_FOUND: "We couldn't find that product.",
  NOT_PURCHASABLE: "Sorry, that item isn't available right now.",
  CART_NOT_FOUND: "We couldn't find your cart. Please add an item to start a new one.",
  LINE_NOT_FOUND: "That item is no longer in your cart.",
  RATE_LIMITED: "You're doing that a little too quickly. Please try again in a moment.",
  UNEXPECTED: "Something went wrong. Please try again.",
};

export class CartError extends Error {
  readonly code: CartErrorCode;

  constructor(code: CartErrorCode) {
    super(CART_ERROR_MESSAGES[code]);
    this.name = "CartError";
    this.code = code;
  }

  /** Customer-safe message. */
  get safeMessage(): string {
    return CART_ERROR_MESSAGES[this.code];
  }
}

export const isCartError = (e: unknown): e is CartError => e instanceof CartError;
