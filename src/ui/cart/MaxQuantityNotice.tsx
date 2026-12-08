import { Notice } from "../primitives/Notice";
import { MAX_QUANTITY } from "./types";

/** Shown when the 99 cap truncated an add (C5). */
export function MaxQuantityNotice({ quantity = MAX_QUANTITY }: { quantity?: number }) {
  return (
    <Notice tone="info" title="Maximum quantity reached">
      Only {MAX_QUANTITY} of this item can be ordered. Your cart has {quantity}.
    </Notice>
  );
}
