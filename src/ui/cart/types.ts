// UI-facing action contract. `ui` must not import from `app`, so the shape the server actions
// return is described structurally. The real `CartActionState` is a subtype of this.
export type CartActionResult =
  | { readonly status: "idle" }
  | {
      readonly status: "success";
      readonly message: string;
      /** Add only: resulting line quantity. */
      readonly quantity?: number;
      /** Add only: the 99 cap truncated the add (C5). */
      readonly clamped?: boolean;
    }
  | { readonly status: "error"; readonly message: string };

/**
 * A `useActionState`-compatible server action. `prev` is `never` so any action whose state is a
 * subtype of `CartActionResult` (such as the app's `CartActionState`) is assignable.
 */
export type CartFormAction = (prev: never, formData: FormData) => Promise<CartActionResult>;

export const IDLE_RESULT: CartActionResult = { status: "idle" };

export const MAX_QUANTITY = 99;

/** Name used in accessible labels, e.g. "Sample candle, Small". */
export function lineLabel(productName: string, variantName: string): string {
  return variantName ? `${productName}, ${variantName}` : productName;
}
