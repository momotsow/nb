import type { CartLineView } from "@/application/cart/views";
import { cents } from "@/domain/money/money";
import { AvailabilityNotice } from "../catalogue/AvailabilityNotice";
import { Button } from "../primitives/Button";
import { Notice } from "../primitives/Notice";
import { Price } from "../primitives/Price";
import { QuantityControl } from "./QuantityControl";
import { lineLabel } from "./types";

export type CartLineProps = {
  line: CartLineView;
  /** Form actions from `useActionState`, owned by the parent so announcements survive removal. */
  updateFormAction: (formData: FormData) => void;
  removeFormAction: (formData: FormData) => void;
  pending?: boolean;
  /** Id of the cart-level error element, linked to the quantity input when present. */
  errorId?: string;
};

export function CartLine({
  line,
  updateFormAction,
  removeFormAction,
  pending = false,
  errorId,
}: CartLineProps) {
  const label = lineLabel(line.productName, line.variantName);

  return (
    <li
      className="flex flex-col gap-3 border-b border-(--nb-border) py-4"
      data-variant-id={line.variantId}
    >
      <div className="flex gap-4">
        <div className="size-24 shrink-0 overflow-hidden rounded-xl bg-(--nb-surface)">
          {line.image ? (
            // Media is resolved by MediaProvider with fixed dimensions.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={line.image.mediaRef}
              alt={line.image.alt}
              width={line.image.width}
              height={line.image.height}
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
          ) : (
            <div aria-hidden="true" className="size-full" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="text-base font-medium text-(--nb-text)">{line.productName}</h3>
          {line.variantName ? (
            <p className="text-sm text-(--nb-muted)">{line.variantName}</p>
          ) : null}
          {line.unavailable ? null : (
            <p className="text-sm text-(--nb-text)">
              <Price amount={cents(line.unitPriceCents)} /> each
            </p>
          )}
          {line.priceUpdated && !line.unavailable ? (
            <p className="text-sm font-medium text-(--nb-text)">
              Price updated: now <Price amount={cents(line.unitPriceCents)} /> each
            </p>
          ) : null}
          {!line.unavailable && line.availability === "LOW_STOCK" ? (
            <AvailabilityNotice availability="LOW_STOCK" />
          ) : null}
        </div>
        {line.unavailable ? null : (
          <p className="text-right text-base font-medium text-(--nb-text)">
            <span className="sr-only">Line total: </span>
            <Price amount={cents(line.lineSubtotalCents)} />
          </p>
        )}
      </div>

      {line.unavailable ? (
        <Notice tone="info" title="No longer available">
          {label} can&apos;t be purchased right now and isn&apos;t included in your subtotal. Remove
          it to continue.
        </Notice>
      ) : null}

      <div className="flex flex-wrap items-end justify-between gap-3">
        {line.unavailable ? (
          <span />
        ) : (
          <QuantityControl
            key={line.quantity}
            variantId={line.variantId}
            quantity={line.quantity}
            label={label}
            formAction={updateFormAction}
            pending={pending}
            {...(errorId ? { errorId } : {})}
          />
        )}
        <form action={removeFormAction}>
          <input type="hidden" name="variantId" value={line.variantId} />
          <Button
            type="submit"
            variant="secondary"
            disabled={pending}
            aria-label={`Remove ${label} from cart`}
          >
            Remove
          </Button>
        </form>
      </div>
    </li>
  );
}
