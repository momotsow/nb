import { z } from "zod";

import type { CartData } from "@/data/cart/types";
import { cartSubtotal, detectPriceChange, lineSubtotal, parseQuantity } from "@/domain/cart/cart";
import { cents } from "@/domain/money/money";
import { generateCartToken, hashCartToken, parseCartToken } from "@/integrations/cart-token/token";
import {
  checkCartMutationRateLimit,
  checkClientIpRateLimit,
  type RateLimiter,
} from "@/integrations/ratelimit/rate-limiter";
import {
  analytics as defaultAnalytics,
  type AnalyticsProvider,
} from "@/integrations/analytics/provider";
import {
  createErrorReporter,
  type ErrorReporter,
} from "@/integrations/observability/error-reporter";
import type { CartVariantFacts } from "../catalogue/views";
import { CartError, isCartError, type CartErrorCode } from "./errors";
import {
  cartViewSchema,
  EMPTY_CART_VIEW,
  REMOVED_PRODUCT_NAME,
  type CartLineView,
  type CartView,
} from "./views";

export interface AddResult {
  readonly quantity: number;
  /** True when the 99 cap truncated the increment (drives the non-blocking notice, E-6). */
  readonly clamped: boolean;
  /** Only set when a cart was created. The action layer sets the cookie. */
  readonly newToken?: string;
}

export interface MutationResult {
  /** Total items in the cart after the mutation. */
  readonly itemCount: number;
}

export interface MutationContext {
  /** Hashed client identifier (e.g. IP hash) for the per-client limit. Optional. */
  readonly clientKey?: string;
}

export interface CartService {
  getCart(token: string | null): Promise<CartView>;
  addItem(
    token: string | null,
    input: { variantId: string; quantity: number },
    ctx?: MutationContext,
  ): Promise<AddResult>;
  updateQuantity(
    token: string,
    input: { variantId: string; quantity: number },
    ctx?: MutationContext,
  ): Promise<MutationResult>;
  removeItem(token: string, variantId: string, ctx?: MutationContext): Promise<MutationResult>;
  clear(token: string, ctx?: MutationContext): Promise<MutationResult>;
  getItemCount(token: string | null): Promise<number>;
}

/** The only catalogue capability the cart needs (Spec 2 contract). */
export interface CartCatalogue {
  getVariantsForCart(ids: readonly string[]): Promise<CartVariantFacts[]>;
}

export interface CartServiceDeps {
  readonly data: CartData;
  readonly catalogue: CartCatalogue;
  readonly rateLimiter: RateLimiter;
  readonly now?: () => Date;
  readonly generateToken?: () => string;
  /** Defaults to the allow-listed foundation provider. */
  readonly analytics?: AnalyticsProvider;
  /** Receives failures with SafeContext only (op + code). Defaults to the no-op reporter. */
  readonly reporter?: ErrorReporter;
}

const mutationInputSchema = z.object({
  variantId: z.string().min(1).max(128),
  quantity: z.unknown(),
});

const variantIdSchema = z.string().min(1).max(128);

export function createCartService(deps: CartServiceDeps): CartService {
  const { data, catalogue } = deps;
  const reporter = deps.reporter ?? createErrorReporter();

  /**
   * Reports a failure with SafeContext only (O-1, O-2). The original error is never forwarded:
   * driver/ORM messages can embed query parameters (token hashes, quantities, variant ids), so a
   * fresh error carrying only the original error's name is captured instead.
   */
  function report(op: string, code: CartErrorCode, cause?: unknown) {
    try {
      const err = new Error("Cart operation failed");
      err.name = cause instanceof Error ? cause.name : "CartFailure";
      reporter.capture(err, { op, code });
    } catch {
      /* reporting must never fail a cart operation */
    }
  }

  // Wraps the limiter so a limiter failure is reported, then rethrown so the fail-closed wrapper
  // still refuses the request.
  const rateLimiter: RateLimiter = {
    async check(key, limit, windowSec) {
      try {
        return await deps.rateLimiter.check(key, limit, windowSec);
      } catch (e) {
        report("cart.ratelimit", "RATE_LIMITED", e);
        throw e;
      }
    },
  };
  const now = deps.now ?? (() => new Date());
  const newToken = deps.generateToken ?? generateCartToken;
  const tracker = deps.analytics ?? defaultAnalytics;

  /** Analytics is fire-and-forget: a failure here must never fail a cart operation. */
  function emit(fn: () => void) {
    try {
      fn();
    } catch {
      /* ignore */
    }
  }

  /** Looks up the live (non-expired) cart for an untrusted token. Malformed tokens never hit the DB. */
  async function findCart(token: string | null) {
    const valid = parseCartToken(token);
    if (!valid) return null;
    return data.findByTokenHash(hashCartToken(valid), now());
  }

  async function enforceRateLimit(token: string | null, ctx?: MutationContext) {
    const valid = parseCartToken(token);
    if (valid) {
      const r = await checkCartMutationRateLimit(rateLimiter, hashCartToken(valid));
      if (!r.allowed) throw new CartError("RATE_LIMITED");
    }
    if (ctx?.clientKey) {
      const r = await checkClientIpRateLimit(rateLimiter, ctx.clientKey);
      if (!r.allowed) throw new CartError("RATE_LIMITED");
    }
  }

  function parseMutation(input: { variantId: string; quantity: unknown }) {
    const parsed = mutationInputSchema.safeParse(input);
    if (!parsed.success) throw new CartError("INVALID_INPUT");
    const q = parseQuantity(parsed.data.quantity);
    if (!q.ok) throw new CartError("INVALID_INPUT");
    return { variantId: parsed.data.variantId, quantity: q.value };
  }

  /** Server-side facts for one variant. Client-supplied prices are never read. */
  async function purchasableFacts(variantId: string): Promise<CartVariantFacts> {
    const facts = (await catalogue.getVariantsForCart([variantId])).find(
      (f) => f.variantId === variantId,
    );
    if (!facts) throw new CartError("VARIANT_NOT_FOUND");
    if (!facts.isPurchasable) throw new CartError("NOT_PURCHASABLE");
    return facts;
  }

  /** Any non-CartError becomes UNEXPECTED so internals never reach callers. */
  async function guard<T>(op: string, fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (isCartError(e)) {
        if (e.code === "UNEXPECTED") report(op, "UNEXPECTED", e);
        throw e;
      }
      report(op, "UNEXPECTED", e);
      throw new CartError("UNEXPECTED");
    }
  }

  async function buildView(cartId: string): Promise<CartView> {
    const items = await data.listItems(cartId);
    if (items.length === 0) return EMPTY_CART_VIEW;
    const facts = await catalogue.getVariantsForCart(items.map((i) => i.variantId));
    const byId = new Map(facts.map((f) => [f.variantId, f]));

    const lines: CartLineView[] = items.map((item) => {
      const f = byId.get(item.variantId);
      if (!f) {
        // Hard-deleted variant: keep and flag, never silently drop (FR-7).
        return {
          variantId: item.variantId,
          productId: null,
          productName: REMOVED_PRODUCT_NAME,
          variantName: "",
          image: null,
          quantity: item.quantity,
          unitPriceCents: 0,
          lineSubtotalCents: 0,
          availability: "OUT_OF_STOCK",
          unavailable: true,
          priceUpdated: false,
        };
      }
      const unit = cents(f.priceCents);
      return {
        variantId: item.variantId,
        productId: f.productId,
        productName: f.productName,
        variantName: f.variantName,
        image: f.hero,
        quantity: item.quantity,
        unitPriceCents: unit,
        lineSubtotalCents: lineSubtotal(unit, item.quantity),
        availability: f.availability,
        unavailable: !f.isPurchasable,
        priceUpdated: detectPriceChange(cents(item.lastSeenPriceCents), unit),
      };
    });

    const payable = lines.filter((l) => !l.unavailable);
    const view = {
      lines,
      subtotalCents: cartSubtotal(
        payable.map((l) => ({ unit: cents(l.unitPriceCents), qty: l.quantity })),
      ),
      currency: "ZAR" as const,
      lineCount: lines.length,
      itemCount: lines.reduce((n, l) => n + l.quantity, 0),
      anyUnavailable: lines.some((l) => l.unavailable),
      anyPriceUpdated: lines.some((l) => l.priceUpdated),
    };
    const checked = cartViewSchema.safeParse(view);
    if (!checked.success) throw new CartError("UNEXPECTED");
    return checked.data;
  }

  async function mutationResult(cartId: string): Promise<MutationResult> {
    return { itemCount: await data.countItems(cartId) };
  }

  async function requireCart(token: string) {
    const cart = await findCart(token);
    if (!cart) throw new CartError("CART_NOT_FOUND");
    return cart;
  }

  return {
    getCart: (token) =>
      guard("cart.get", async () => {
        const cart = await findCart(token);
        const view = cart ? await buildView(cart.id) : EMPTY_CART_VIEW;
        if (view.lineCount > 0) {
          emit(() =>
            tracker.track("cart_viewed", {
              lineCount: view.lineCount,
              hasUnavailable: view.anyUnavailable,
              anyPriceUpdated: view.anyPriceUpdated,
            }),
          );
        }
        return view;
      }),

    getItemCount: (token) =>
      guard("cart.count", async () => {
        const cart = await findCart(token);
        return cart ? data.countItems(cart.id) : 0;
      }),

    addItem: (token, input, ctx) =>
      guard("cart.add", async () => {
        const { variantId, quantity } = parseMutation(input);
        await enforceRateLimit(token, ctx);
        const facts = await purchasableFacts(variantId);

        let cart = await findCart(token);
        let created: string | undefined;
        if (!cart) {
          created = newToken();
          cart = await data.create({ tokenHash: hashCartToken(created), now: now() });
          // Opportunistic cleanup (C4). Best effort, never blocks the add.
          void data.purgeExpired({ now: now() }).catch(() => undefined);
        }

        const result = await data.addItem({
          cartId: cart.id,
          variantId,
          quantity,
          priceCents: facts.priceCents,
          now: now(),
        });
        emit(() =>
          tracker.track("add_to_cart", {
            variantId,
            quantity: result.quantity,
            clamped: result.clamped,
          }),
        );
        return {
          quantity: result.quantity,
          clamped: result.clamped,
          ...(created ? { newToken: created } : {}),
        };
      }),

    updateQuantity: (token, input, ctx) =>
      guard("cart.update", async () => {
        const { variantId, quantity } = parseMutation(input);
        await enforceRateLimit(token, ctx);
        const cart = await requireCart(token);
        const facts = await purchasableFacts(variantId);
        const updated = await data.updateQuantity({
          cartId: cart.id,
          variantId,
          quantity,
          priceCents: facts.priceCents,
          now: now(),
        });
        if (!updated) throw new CartError("LINE_NOT_FOUND");
        emit(() => tracker.track("cart_quantity_updated", { variantId, quantity }));
        return mutationResult(cart.id);
      }),

    removeItem: (token, variantId, ctx) =>
      guard("cart.remove", async () => {
        if (!variantIdSchema.safeParse(variantId).success) throw new CartError("INVALID_INPUT");
        await enforceRateLimit(token, ctx);
        const cart = await requireCart(token);
        const removed = await data.deleteLine({ cartId: cart.id, variantId, now: now() });
        if (!removed) throw new CartError("LINE_NOT_FOUND");
        emit(() => tracker.track("remove_from_cart", { variantId }));
        return mutationResult(cart.id);
      }),

    clear: (token, ctx) =>
      guard("cart.clear", async () => {
        await enforceRateLimit(token, ctx);
        const cart = await requireCart(token);
        await data.clear({ cartId: cart.id, now: now() });
        return { itemCount: 0 };
      }),
  };
}
