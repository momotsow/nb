import { Link } from "../primitives/Link";
import { ErrorState } from "../states/ErrorState";

/** Shown when the cart cannot be read. Never exposes internals. */
export function CartLoadError() {
  return (
    <ErrorState
      title="We couldn't load your cart"
      description="Something went wrong on our side. Your items are safe. Please try again."
      action={
        <Link href="/cart" display="standalone">
          Try again
        </Link>
      }
    />
  );
}
