import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";

import { cartService } from "@/application/cart/runtime";
import { CART_COOKIE_NAME } from "@/integrations/cart-token/cookie";
import { CartBadge } from "@/ui/cart/CartBadge";

// Reads the cart cookie, which is request-time data. Under cacheComponents it must sit inside
// Suspense so the rest of the layout stays in the static shell. Read-only: never creates a cart.
async function LiveCartBadge() {
  const token = (await cookies()).get(CART_COOKIE_NAME)?.value ?? null;
  // The count checks cart expiry against the current time; mark this as request-time work so
  // runtime prerenders don't trip on `new Date()`.
  await connection();
  let count: number | null = null;
  try {
    count = await (await cartService()).getItemCount(token);
  } catch {
    // The badge is navigation: fail soft with no count.
  }
  return <CartBadge count={count} />;
}

export function HeaderCartBadge() {
  return (
    <Suspense fallback={<CartBadge count={null} />}>
      <LiveCartBadge />
    </Suspense>
  );
}
