// Result types for the cart server actions, shared with `useActionState` consumers.
// Plain module (not 'use server') so types and the initial state can be imported by client code.
import type { CartErrorCode } from "@/application/cart/errors";

export type CartActionKind = "add" | "update" | "remove" | "clear";

export type CartActionState =
  | { readonly status: "idle" }
  | {
      readonly status: "success";
      readonly action: CartActionKind;
      /** Customer-safe text for the live region. */
      readonly message: string;
      /** Resulting line quantity (add only). */
      readonly quantity?: number;
      /** True when the 99 cap truncated the add (C5): drives the max-quantity notice. */
      readonly clamped?: boolean;
      /** Total items in the cart after update, remove and clear. */
      readonly itemCount?: number;
    }
  | {
      readonly status: "error";
      readonly action: CartActionKind;
      readonly code: CartErrorCode;
      /** Customer-safe text only. */
      readonly message: string;
    };

export const INITIAL_CART_ACTION_STATE: CartActionState = { status: "idle" };
