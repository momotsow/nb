// Cart read model. Validated with Zod before it leaves the application layer (fail closed).
// Money is integer ZAR cents. No token, cart id or lastSeenPriceCents is ever exposed.
import { z } from "zod";

import { availabilitySchema, mediaViewSchema } from "../catalogue/views";

const centsSchema = z.number().int().nonnegative();

export const cartLineViewSchema = z
  .object({
    variantId: z.string().min(1),
    productId: z.string().min(1).nullable(),
    productName: z.string().min(1),
    variantName: z.string(),
    image: mediaViewSchema.nullable(),
    quantity: z.number().int().min(1).max(99),
    /** Current catalogue price at read time (ST-1). 0 for lines whose variant no longer exists. */
    unitPriceCents: centsSchema,
    lineSubtotalCents: centsSchema,
    availability: availabilitySchema,
    unavailable: z.boolean(),
    priceUpdated: z.boolean(),
  })
  .strict();

export const cartViewSchema = z
  .object({
    lines: z.array(cartLineViewSchema),
    /** Over purchasable lines only; unavailable lines are excluded. */
    subtotalCents: centsSchema,
    currency: z.literal("ZAR"),
    lineCount: z.number().int().nonnegative(),
    /** Sum of quantities across all lines, including unavailable ones. */
    itemCount: z.number().int().nonnegative(),
    anyUnavailable: z.boolean(),
    anyPriceUpdated: z.boolean(),
  })
  .strict();

export type CartLineView = z.infer<typeof cartLineViewSchema>;
export type CartView = z.infer<typeof cartViewSchema>;

export const EMPTY_CART_VIEW: CartView = Object.freeze({
  lines: [],
  subtotalCents: 0,
  currency: "ZAR",
  lineCount: 0,
  itemCount: 0,
  anyUnavailable: false,
  anyPriceUpdated: false,
}) as CartView;

/** Name shown for a line whose variant was hard-deleted from the catalogue. */
export const REMOVED_PRODUCT_NAME = "Item no longer available";
