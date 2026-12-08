"use client";

import { useActionState } from "react";

import type { CartView } from "@/application/cart/views";
import { LiveRegion } from "../primitives/LiveRegion";
import { Link } from "../primitives/Link";
import { EmptyState } from "../states/EmptyState";
import { CartLine } from "./CartLine";
import { CartSummary } from "./CartSummary";
import { IDLE_RESULT, type CartActionResult, type CartFormAction } from "./types";

export type CartContentsProps = {
  cart: CartView;
  updateAction: CartFormAction;
  removeAction: CartFormAction;
};

type Action = (prev: CartActionResult, formData: FormData) => Promise<CartActionResult>;

export const EMPTY_CART_TITLE = "Your cart is empty";
const ERROR_ID = "cart-action-error";

/**
 * Owns the action state so announcements persist after a removed line unmounts.
 * No optimistic UI: the list re-renders from the server's authoritative CartView.
 */
export function CartContents({ cart, updateAction, removeAction }: CartContentsProps) {
  const [updateState, updateFormAction, updating] = useActionState(
    updateAction as Action,
    IDLE_RESULT,
  );
  const [removeState, removeFormAction, removing] = useActionState(
    removeAction as Action,
    IDLE_RESULT,
  );
  const pending = updating || removing;
  const failure = [removeState, updateState].find((s) => s.status === "error");
  const latest = removeState.status !== "idle" ? removeState : updateState;

  // Action outcome wins; otherwise describe notices that are visible on load.
  const noticeMessage = [
    cart.anyPriceUpdated ? "Some prices have been updated." : "",
    cart.anyUnavailable ? "Some items are unavailable and not included in the subtotal." : "",
  ]
    .filter(Boolean)
    .join(" ");
  const announcement = latest.status === "idle" ? noticeMessage : latest.message;

  return (
    <div className="flex flex-col gap-6">
      <LiveRegion message={announcement} />
      {failure ? (
        <p id={ERROR_ID} role="alert" className="text-sm text-(--nb-danger)">
          {failure.message}
        </p>
      ) : null}
      {cart.lines.length === 0 ? (
        <EmptyState
          title={EMPTY_CART_TITLE}
          description="Browse the shop to find something you like."
          action={
            <Link href="/shop" display="standalone">
              Continue shopping
            </Link>
          }
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
          <section aria-labelledby="cart-items-heading">
            <h2 id="cart-items-heading" className="sr-only">
              Cart items
            </h2>
            <ul>
              {cart.lines.map((line) => (
                <CartLine
                  key={line.variantId}
                  line={line}
                  updateFormAction={updateFormAction}
                  removeFormAction={removeFormAction}
                  pending={pending}
                  {...(failure ? { errorId: ERROR_ID } : {})}
                />
              ))}
            </ul>
          </section>
          <CartSummary
            subtotalCents={cart.subtotalCents}
            itemCount={cart.itemCount}
            anyUnavailable={cart.anyUnavailable}
            anyPriceUpdated={cart.anyPriceUpdated}
          />
        </div>
      )}
    </div>
  );
}
