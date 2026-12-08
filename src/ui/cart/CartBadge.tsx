import NextLink from "next/link";

export type CartBadgeProps = {
  /** Total items in the cart. `null` means unknown (loading or failed): no count is shown. */
  count: number | null;
};

/** Header link to the cart with an item count. Count is announced via the accessible name. */
export function CartBadge({ count }: CartBadgeProps) {
  const known = count !== null;
  const label = !known
    ? "Cart"
    : count === 0
      ? "Cart, empty"
      : `Cart, ${count} ${count === 1 ? "item" : "items"}`;
  return (
    <NextLink
      href="/cart"
      aria-label={label}
      className="inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2 text-(--nb-text) hover:underline"
    >
      <span aria-hidden="true">Cart</span>
      {known && count > 0 ? (
        <span
          aria-hidden="true"
          className="inline-flex min-w-6 items-center justify-center rounded-full bg-(--nb-text) px-1.5 text-xs text-(--nb-bg)"
        >
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </NextLink>
  );
}
