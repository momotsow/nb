// Plain row types returned by the cart data layer. No Prisma types leak out.

export const CART_TTL_DAYS = 30;
export const CART_TTL_MS = CART_TTL_DAYS * 24 * 60 * 60 * 1000;

export interface CartRow {
  readonly id: string;
  readonly expiresAt: Date;
}

export interface CartItemRow {
  readonly variantId: string;
  readonly quantity: number;
  readonly lastSeenPriceCents: number;
}

export interface AddItemInput {
  readonly cartId: string;
  readonly variantId: string;
  /** Quantity to add (1..99, validated by the domain). */
  readonly quantity: number;
  /** Current catalogue price, stored as the change-detection baseline. */
  readonly priceCents: number;
  readonly now?: Date;
}

export interface AddItemResult {
  readonly quantity: number;
  /** True when the 99 cap truncated the requested increment. */
  readonly clamped: boolean;
}

export interface UpdateQuantityInput {
  readonly cartId: string;
  readonly variantId: string;
  readonly quantity: number;
  readonly priceCents: number;
  readonly now?: Date;
}

export interface CartData {
  /** Cart for a token hash, only if not expired. */
  findByTokenHash(tokenHash: string, now?: Date): Promise<CartRow | null>;
  create(input: { tokenHash: string; now?: Date }): Promise<CartRow>;
  listItems(cartId: string): Promise<CartItemRow[]>;
  /** Sum of quantities across lines. */
  countItems(cartId: string): Promise<number>;
  /** Atomic upsert (E-4). Also slides the cart expiry in the same transaction. */
  addItem(input: AddItemInput): Promise<AddItemResult>;
  /** Sets quantity and re-baselines the price. Null when the line does not exist. */
  updateQuantity(input: UpdateQuantityInput): Promise<{ quantity: number } | null>;
  /** True when a line was removed. */
  deleteLine(input: { cartId: string; variantId: string; now?: Date }): Promise<boolean>;
  /** Removes all lines, keeps the cart. Returns the number of lines removed. */
  clear(input: { cartId: string; now?: Date }): Promise<number>;
  /** Sets expiresAt to now + 30 days. */
  extendExpiry(cartId: string, now?: Date): Promise<void>;
  /** Deletes expired carts (lines cascade). Bounded by `limit`. Returns carts removed. */
  purgeExpired(options?: { now?: Date; limit?: number }): Promise<number>;
}
