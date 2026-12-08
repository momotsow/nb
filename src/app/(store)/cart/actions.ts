"use server";

import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";

import { cartService } from "@/application/cart/runtime";
import { CART_COOKIE_NAME, cartCookieOptions } from "@/integrations/cart-token/cookie";
import { createErrorReporter } from "@/integrations/observability/error-reporter";
import type { CartActionState } from "./action-state";
import {
  addToCart,
  clearCart,
  removeItem,
  updateQuantity,
  type CartActionDeps,
} from "./cart-actions-core";

// Cookies can only be written in a Server Function or Route Handler, so all cookie access lives
// here. `cookies()` and `headers()` are request-time APIs: these actions are never prerendered.
// This file only exports async functions (a 'use server' requirement); types live elsewhere.

const reporter = createErrorReporter();

async function clientKey(): Promise<string | undefined> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip");
  // Hashed so raw IPs are never used as bucket keys.
  return ip ? createHash("sha256").update(ip).digest("hex") : undefined;
}

function deps(): CartActionDeps {
  return {
    service: cartService,
    readCookie: async () => (await cookies()).get(CART_COOKIE_NAME)?.value,
    writeCookie: async (token) => {
      (await cookies()).set(CART_COOKIE_NAME, token, cartCookieOptions());
    },
    revalidate: () => revalidatePath("/cart"),
    clientKey,
    reporter,
  };
}

// The (prevState, formData) signature is what `useActionState` expects.
export async function addToCartAction(
  _prev: CartActionState,
  formData: FormData,
): Promise<CartActionState> {
  return addToCart(deps(), formData);
}

export async function updateQuantityAction(
  _prev: CartActionState,
  formData: FormData,
): Promise<CartActionState> {
  return updateQuantity(deps(), formData);
}

export async function removeItemAction(
  _prev: CartActionState,
  formData: FormData,
): Promise<CartActionState> {
  return removeItem(deps(), formData);
}

export async function clearCartAction(
  _prev: CartActionState,
  _formData?: FormData,
): Promise<CartActionState> {
  void _prev;
  void _formData;
  return clearCart(deps());
}
