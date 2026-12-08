// Framework-free core of the cart server actions. The 'use server' module wires real cookies,
// headers and revalidation into these functions; tests wire fakes.
import { z } from "zod";

import type { CartService } from "@/application/cart/cart-service";
import { CartError, isCartError, type CartErrorCode } from "@/application/cart/errors";
import type { ErrorReporter } from "@/integrations/observability/error-reporter";
import { parseCartToken } from "@/integrations/cart-token/token";
import type { CartActionKind, CartActionState } from "./action-state";

export interface CartActionDeps {
  readonly service: () => Promise<CartService>;
  /** Raw (untrusted) cookie value. */
  readonly readCookie: () => Promise<string | undefined> | string | undefined;
  readonly writeCookie: (token: string) => Promise<void> | void;
  readonly revalidate: () => void;
  /** Hashed client identifier for the per-client rate limit. */
  readonly clientKey: () => Promise<string | undefined>;
  /** Receives unexpected failures with SafeContext only (op + code). */
  readonly reporter?: ErrorReporter;
}

// Only identifiers and a whole-number quantity are accepted. There is deliberately no price field:
// unknown form keys are ignored and prices always come from the catalogue.
const variantIdSchema = z.string().min(1).max(128);
const quantitySchema = z
  .string()
  .regex(/^\d{1,3}$/)
  .transform(Number);

const addSchema = z.object({ variantId: variantIdSchema, quantity: quantitySchema });
const removeSchema = z.object({ variantId: variantIdSchema });

const fail = (action: CartActionKind, code: CartErrorCode): CartActionState => ({
  status: "error",
  action,
  code,
  message: new CartError(code).safeMessage,
});

// Errors after which the rendered cart may be stale, so it is refreshed.
const REFRESH_ON: ReadonlySet<CartErrorCode> = new Set([
  "VARIANT_NOT_FOUND",
  "NOT_PURCHASABLE",
  "LINE_NOT_FOUND",
  "CART_NOT_FOUND",
]);

function pick(formData: FormData, ...keys: string[]): Record<string, unknown> {
  return Object.fromEntries(keys.map((k) => [k, formData.get(k) ?? undefined]));
}

async function run(
  deps: CartActionDeps,
  action: CartActionKind,
  exec: (
    svc: CartService,
    token: string | null,
    ctx: { clientKey?: string },
  ) => Promise<{ token?: string; state: CartActionState }>,
  requireToken: boolean,
): Promise<CartActionState> {
  try {
    const token = parseCartToken(await deps.readCookie());
    if (requireToken && !token) return fail(action, "CART_NOT_FOUND");
    const key = await deps.clientKey();
    const svc = await deps.service();
    const result = await exec(svc, token, key ? { clientKey: key } : {});
    // Success: set (new) or slide (existing) the cookie, then refresh /cart.
    const toSet = result.token ?? token;
    if (toSet) await deps.writeCookie(toSet);
    deps.revalidate();
    return result.state;
  } catch (e) {
    const code: CartErrorCode = isCartError(e) ? e.code : "UNEXPECTED";
    // CartErrors come from the service, which already reports its own failures. Anything else
    // (cookie, header, revalidate, service bootstrap) is reported here. The original error is
    // not forwarded: only its name, an op and a code.
    if (!isCartError(e)) {
      try {
        const err = new Error("Cart action failed");
        err.name = e instanceof Error ? e.name : "CartActionFailure";
        deps.reporter?.capture(err, { op: `cart.${action}`, code });
      } catch {
        /* reporting must never change the action result */
      }
    }
    if (REFRESH_ON.has(code)) deps.revalidate();
    return fail(action, code);
  }
}

export function addToCart(deps: CartActionDeps, formData: FormData): Promise<CartActionState> {
  return run(
    deps,
    "add",
    async (svc, token, ctx) => {
      const parsed = addSchema.safeParse(pick(formData, "variantId", "quantity"));
      if (!parsed.success) throw new CartError("INVALID_INPUT");
      const r = await svc.addItem(token, parsed.data, ctx);
      return {
        ...(r.newToken ? { token: r.newToken } : {}),
        state: {
          status: "success",
          action: "add",
          quantity: r.quantity,
          clamped: r.clamped,
          message: r.clamped
            ? `Only 99 of this item can be ordered. Your cart has ${r.quantity}.`
            : "Added to your cart.",
        },
      };
    },
    false,
  );
}

export function updateQuantity(deps: CartActionDeps, formData: FormData): Promise<CartActionState> {
  return run(
    deps,
    "update",
    async (svc, token, ctx) => {
      const parsed = addSchema.safeParse(pick(formData, "variantId", "quantity"));
      if (!parsed.success) throw new CartError("INVALID_INPUT");
      const r = await svc.updateQuantity(token as string, parsed.data, ctx);
      return {
        state: {
          status: "success",
          action: "update",
          quantity: parsed.data.quantity,
          itemCount: r.itemCount,
          message: "Quantity updated.",
        },
      };
    },
    true,
  );
}

export function removeItem(deps: CartActionDeps, formData: FormData): Promise<CartActionState> {
  return run(
    deps,
    "remove",
    async (svc, token, ctx) => {
      const parsed = removeSchema.safeParse(pick(formData, "variantId"));
      if (!parsed.success) throw new CartError("INVALID_INPUT");
      const r = await svc.removeItem(token as string, parsed.data.variantId, ctx);
      return {
        state: {
          status: "success",
          action: "remove",
          itemCount: r.itemCount,
          message: "Item removed from your cart.",
        },
      };
    },
    true,
  );
}

export function clearCart(deps: CartActionDeps): Promise<CartActionState> {
  return run(
    deps,
    "clear",
    async (svc, token, ctx) => {
      const r = await svc.clear(token as string, ctx);
      return {
        state: {
          status: "success",
          action: "clear",
          itemCount: r.itemCount,
          message: "Your cart is empty.",
        },
      };
    },
    true,
  );
}
