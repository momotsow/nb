import type { Metadata } from "next";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";

import type { CartView } from "@/application/cart/views";
import { cartService } from "@/application/cart/runtime";
import { CART_COOKIE_NAME } from "@/integrations/cart-token/cookie";
import { CartContents, CartLoadError } from "@/ui/cart";
import { Skeleton } from "@/ui/states/Skeleton";
import { removeItemAction, updateQuantityAction } from "./actions";

// The cart is private and personal: keep it out of search results and don't follow its links.
// Also listed in the robots disallow list and absent from the sitemap.
export const metadata: Metadata = {
  title: "Your cart",
  robots: { index: false, follow: false },
};

export default function CartPage() {
  // The cart cookie is request-time data, so the body is a dynamic hole inside Suspense.
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <h1 className="font-serif text-4xl text-(--nb-text)">Your cart</h1>
      <Suspense fallback={<CartSkeleton />}>
        <CartBody />
      </Suspense>
    </div>
  );
}

function CartSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-6 w-1/3" label="Loading your cart" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}

// Read-only: a missing, malformed or expired token renders the empty cart. Never creates a cart.
async function CartBody() {
  const token = (await cookies()).get(CART_COOKIE_NAME)?.value ?? null;
  // Expiry is checked against the current time: request-time work only.
  await connection();
  let cart: CartView;
  try {
    cart = await (await cartService()).getCart(token);
  } catch {
    // Customer-safe state only; the error's internals are never rendered.
    return <CartLoadError />;
  }
  return (
    <CartContents cart={cart} updateAction={updateQuantityAction} removeAction={removeItemAction} />
  );
}
