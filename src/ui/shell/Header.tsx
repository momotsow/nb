import type { ReactNode } from "react";
import NextLink from "next/link";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Site header. Navigation lists only routes that exist; later specs extend it.
 * `cartSlot` is supplied by the root layout so request-time cart data stays out of `ui`.
 */
export function Header({ cartSlot }: { cartSlot?: ReactNode }) {
  return (
    <header className="border-b border-(--nb-border) bg-(--nb-bg)">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-3">
        <NextLink
          href="/"
          className="inline-flex min-h-11 items-center font-serif text-2xl text-(--nb-text)"
        >
          Ndalo Bloom
        </NextLink>
        <nav aria-label="Primary" className="flex items-center gap-2">
          {cartSlot}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
