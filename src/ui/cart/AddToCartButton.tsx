"use client";

import { useActionState } from "react";

import { Button } from "../primitives/Button";
import { LiveRegion } from "../primitives/LiveRegion";
import { MaxQuantityNotice } from "./MaxQuantityNotice";
import { IDLE_RESULT, type CartActionResult, type CartFormAction } from "./types";

export type AddToCartButtonProps = {
  variantId: string;
  /** When set, the button is disabled and this is shown as text next to it. */
  disabledReason?: string;
  /** The add-to-cart server action. Without one the button stays disabled. */
  action?: CartFormAction;
};

type Action = (prev: CartActionResult, formData: FormData) => Promise<CartActionResult>;

const NO_ACTION_REASON = "Adding to cart is not available yet.";
const noop: Action = async () => IDLE_RESULT;

/**
 * Replaces the Spec 2 `AddToCartSlot` with the same props (plus the action). Posts the variant id
 * and a quantity of 1 only: there is no price field, so nothing price-like can be tampered with.
 * Works without JavaScript as a plain form post. The outcome and the max-quantity notice are
 * announced through an always-mounted live region.
 */
export function AddToCartButton({ variantId, disabledReason, action }: AddToCartButtonProps) {
  const [state, formAction, pending] = useActionState(
    (action as Action | undefined) ?? noop,
    IDLE_RESULT,
  );
  const reason = disabledReason ?? (action ? undefined : NO_ACTION_REASON);
  const reasonId = `add-to-cart-reason-${variantId}`;
  const clamped = state.status === "success" && state.clamped === true;
  // Errors are announced by their own role="alert" paragraph below.
  const announcement = state.status === "success" ? state.message : "";

  return (
    <form action={formAction} className="flex flex-col gap-2" data-variant-id={variantId}>
      <input type="hidden" name="variantId" value={variantId} />
      <input type="hidden" name="quantity" value="1" />
      <Button
        type="submit"
        disabled={Boolean(reason) || pending}
        {...(reason ? { "aria-describedby": reasonId } : {})}
        className="w-full sm:w-auto"
      >
        Add to cart
      </Button>
      {reason ? (
        <p id={reasonId} className="text-sm text-(--nb-muted)">
          {reason}
        </p>
      ) : null}
      <LiveRegion message={announcement} />
      {state.status === "error" ? (
        <p role="alert" className="text-sm text-(--nb-danger)">
          {state.message}
        </p>
      ) : null}
      {clamped ? (
        <MaxQuantityNotice {...(state.quantity ? { quantity: state.quantity } : {})} />
      ) : null}
    </form>
  );
}
