import { cents } from "@/domain/money/money";
import { Notice } from "../primitives/Notice";
import { Price } from "../primitives/Price";

export type CartSummaryProps = {
  subtotalCents: number;
  itemCount: number;
  anyUnavailable: boolean;
  anyPriceUpdated: boolean;
};

/** Subtotal only. No tax, discount or shipping lines are rendered. */
export function CartSummary({
  subtotalCents,
  itemCount,
  anyUnavailable,
  anyPriceUpdated,
}: CartSummaryProps) {
  return (
    <section
      aria-labelledby="cart-summary-heading"
      className="flex flex-col gap-3 rounded-2xl border border-(--nb-border) bg-(--nb-surface) p-4 text-(--nb-text)"
    >
      <h2 id="cart-summary-heading" className="text-xl">
        Summary
      </h2>
      {anyPriceUpdated ? (
        <Notice tone="info" title="Prices updated">
          Some prices have changed since you added them. The amounts below are current.
        </Notice>
      ) : null}
      {anyUnavailable ? (
        <Notice tone="info" title="Some items are unavailable">
          Unavailable items are not included in the subtotal.
        </Notice>
      ) : null}
      <p className="flex items-baseline justify-between gap-4">
        <span>
          Subtotal
          <span className="sr-only">
            {" "}
            ({itemCount} {itemCount === 1 ? "item" : "items"})
          </span>
        </span>
        <span className="text-lg font-medium">
          <Price amount={cents(subtotalCents)} />
        </span>
      </p>
    </section>
  );
}
