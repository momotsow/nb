"use client";

import { useRef, useState, useSyncExternalStore } from "react";

import { Button } from "../primitives/Button";
import { MAX_QUANTITY } from "./types";

export type QuantityControlProps = {
  variantId: string;
  quantity: number;
  /** Accessible context, e.g. "Sample candle, Small". */
  label: string;
  /** Form action (from `useActionState`). Omit the control's submit when pending. */
  formAction: (formData: FormData) => void;
  pending?: boolean;
  /** Id of an element describing a failure for this line. */
  errorId?: string;
};

const subscribe = () => () => {};

/**
 * Number input with an explicit "Update" submit, so it works without JavaScript. The +/- buttons
 * are progressive enhancement: they only appear once hydrated and only change the field value.
 * Nothing is sent until "Update" is pressed, so there are no surprise submissions.
 */
export function QuantityControl({
  variantId,
  quantity,
  label,
  formAction,
  pending = false,
  errorId,
}: QuantityControlProps) {
  const enhanced = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [value, setValue] = useState(String(quantity));
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = `qty-${variantId}`;

  const step = (delta: number) => {
    const current = Number.parseInt(value, 10);
    const base = Number.isNaN(current) ? quantity : current;
    setValue(String(Math.min(MAX_QUANTITY, Math.max(1, base + delta))));
  };

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="variantId" value={variantId} />
      <div className="flex flex-col gap-1">
        <label htmlFor={inputId} className="text-sm text-(--nb-text)">
          Quantity <span className="sr-only">for {label}</span>
        </label>
        <div className="flex items-center gap-1">
          {enhanced ? (
            <Button
              variant="secondary"
              className="px-0"
              aria-label={`Decrease quantity of ${label}`}
              disabled={pending}
              onClick={() => step(-1)}
            >
              <span aria-hidden="true">−</span>
            </Button>
          ) : null}
          <input
            ref={inputRef}
            id={inputId}
            name="quantity"
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_QUANTITY}
            step={1}
            required
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-describedby={errorId}
            className="min-h-11 w-20 rounded-lg border border-(--nb-border) bg-(--nb-bg) px-3 text-center text-(--nb-text)"
          />
          {enhanced ? (
            <Button
              variant="secondary"
              className="px-0"
              aria-label={`Increase quantity of ${label}`}
              disabled={pending}
              onClick={() => step(1)}
            >
              <span aria-hidden="true">+</span>
            </Button>
          ) : null}
        </div>
      </div>
      <Button
        type="submit"
        variant="secondary"
        disabled={pending}
        aria-label={`Update quantity for ${label}`}
      >
        Update
      </Button>
    </form>
  );
}
