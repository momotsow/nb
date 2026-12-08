// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { renderInTheme, themes } from "../test-utils";
import { AddToCartButton } from "./AddToCartButton";
import type { CartActionResult } from "./types";
import { CartContents } from "./CartContents";
import { CartLoadError } from "./CartLoadError";
import { CartSummary } from "./CartSummary";
import { cart, emptyCart, failAction, mixedCart, okAction } from "./fixtures";
import { MaxQuantityNotice } from "./MaxQuantityNotice";
import { QuantityControl } from "./QuantityControl";

afterEach(cleanup);

const actions = { updateAction: okAction, removeAction: okAction };

const cases = {
  "cart with a line": () => <CartContents cart={cart} {...actions} />,
  "empty cart": () => <CartContents cart={emptyCart} {...actions} />,
  "unavailable and price updated": () => <CartContents cart={mixedCart} {...actions} />,
  "load error": () => <CartLoadError />,
  "max quantity": () => <MaxQuantityNotice />,
  "add to cart button": () => <AddToCartButton variantId="v1" action={okAction} />,
  "add to cart disabled": () => (
    <AddToCartButton variantId="v1" disabledReason="This option is out of stock." />
  ),
  summary: () => <CartSummary subtotalCents={100} itemCount={1} anyUnavailable anyPriceUpdated />,
};

describe.each(themes)("axe in %s theme", (theme) => {
  it.each(Object.entries(cases))("%s has no violations", async (_name, Case) => {
    const { violations } = await renderInTheme(<Case />, theme);
    expect(violations).toEqual([]);
  });
});

describe("CartContents", () => {
  it("shows the empty state with a way back to the shop", () => {
    render(<CartContents cart={emptyCart} {...actions} />);
    expect(screen.getByRole("heading", { name: "Your cart is empty" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Continue shopping" }).getAttribute("href")).toBe(
      "/shop",
    );
  });

  it("names Remove and quantity controls with product and variant", () => {
    render(<CartContents cart={cart} {...actions} />);
    expect(
      screen.getByRole("button", { name: "Remove Sample candle, Small from cart" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("spinbutton", { name: /Quantity for Sample candle, Small/ }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Update quantity for Sample candle, Small" }),
    ).toBeTruthy();
  });

  it("flags unavailable lines, offers only Remove and excludes them from the summary", () => {
    render(<CartContents cart={mixedCart} {...actions} />);
    expect(screen.getByText("No longer available")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Remove Sample candle, Large from cart" }),
    ).toBeTruthy();
    expect(screen.queryByRole("spinbutton", { name: /Large/ })).toBeNull();
    expect(screen.getByText("Unavailable items are not included in the subtotal.")).toBeTruthy();
  });

  it("shows the per-line and cart-level price updated notices", () => {
    render(<CartContents cart={mixedCart} {...actions} />);
    expect(screen.getByText(/Price updated: now/)).toBeTruthy();
    expect(screen.getByText("Prices updated")).toBeTruthy();
  });

  it("renders a subtotal only, with no tax, discount or shipping lines", () => {
    render(<CartContents cart={cart} {...actions} />);
    expect(screen.getByText("Subtotal", { exact: false })).toBeTruthy();
    expect(screen.queryByText(/tax|discount|shipping/i)).toBeNull();
  });

  it("announces a successful remove in a live region that outlives the line", async () => {
    const user = userEvent.setup();
    render(<CartContents cart={cart} {...actions} />);
    await user.click(screen.getByRole("button", { name: /Remove Sample candle/ }));
    await waitFor(() =>
      expect(screen.getAllByRole("status").some((r) => r.textContent === "Done.")).toBe(true),
    );
  });

  it("shows a customer-safe error as an alert when an action fails", async () => {
    const user = userEvent.setup();
    render(<CartContents cart={cart} updateAction={failAction} removeAction={failAction} />);
    await user.click(screen.getByRole("button", { name: /Update quantity/ }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Something went wrong. Please try again.");
  });
});

describe("QuantityControl keyboard", () => {
  it("is reachable and operable by keyboard, with +/- changing only the field", async () => {
    const user = userEvent.setup();
    render(
      <QuantityControl
        variantId="v1"
        quantity={2}
        label="Sample candle, Small"
        formAction={() => {}}
      />,
    );
    await user.tab();
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "Decrease quantity of Sample candle, Small",
    );
    await user.keyboard("{Enter}");
    const input = screen.getByRole("spinbutton") as HTMLInputElement;
    expect(input.value).toBe("1");
    // Cannot go below 1.
    await user.keyboard("{Enter}");
    expect(input.value).toBe("1");
    await user.tab();
    expect(document.activeElement).toBe(input);
    await user.tab();
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "Increase quantity of Sample candle, Small",
    );
    await user.keyboard(" ");
    expect(input.value).toBe("2");
    await user.tab();
    expect(document.activeElement?.textContent).toBe("Update");
  });

  it("caps the stepper at 99", async () => {
    const user = userEvent.setup();
    render(<QuantityControl variantId="v1" quantity={99} label="X" formAction={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Increase quantity of X" }));
    expect((screen.getByRole("spinbutton") as HTMLInputElement).value).toBe("99");
  });

  it("submits the variant id and typed quantity via Update", async () => {
    const user = userEvent.setup();
    let received: FormData | null = null;
    render(
      <QuantityControl
        variantId="v1"
        quantity={2}
        label="X"
        formAction={(fd) => {
          received = fd;
        }}
      />,
    );
    const input = screen.getByRole("spinbutton");
    await user.clear(input);
    await user.type(input, "5");
    await user.click(screen.getByRole("button", { name: "Update quantity for X" }));
    const fd = received as FormData | null;
    expect(fd?.get("variantId")).toBe("v1");
    expect(fd?.get("quantity")).toBe("5");
  });
});

describe("AddToCartButton", () => {
  it("posts only the variant id and quantity, never a price, and announces success", async () => {
    const user = userEvent.setup();
    let received: FormData | null = null;
    const action = async (_prev: never, fd: FormData): Promise<CartActionResult> => {
      received = fd;
      return { status: "success", message: "Added to your cart.", quantity: 1, clamped: false };
    };
    render(<AddToCartButton variantId="v1" action={action} />);
    await user.click(screen.getByRole("button", { name: "Add to cart" }));
    await waitFor(() =>
      expect(
        screen.getAllByRole("status").some((r) => r.textContent === "Added to your cart."),
      ).toBe(true),
    );
    const fd = received as FormData | null;
    expect([...(fd?.keys() ?? [])].sort()).toEqual(["quantity", "variantId"]);
    expect(fd?.get("variantId")).toBe("v1");
    expect(fd?.get("quantity")).toBe("1");
    expect(screen.queryByText("Maximum quantity reached")).toBeNull();
  });

  it("shows and announces the max-quantity notice when the add was clamped", async () => {
    const user = userEvent.setup();
    const action = async (): Promise<CartActionResult> => ({
      status: "success",
      message: "Only 99 of this item can be ordered. Your cart has 99.",
      quantity: 99,
      clamped: true,
    });
    render(<AddToCartButton variantId="v1" action={action} />);
    await user.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(await screen.findByText("Maximum quantity reached")).toBeTruthy();
    expect(
      screen.getAllByRole("status").some((r) => r.textContent?.startsWith("Only 99 of this item")),
    ).toBe(true);
  });

  it("shows a customer-safe error as an alert", async () => {
    const user = userEvent.setup();
    render(<AddToCartButton variantId="v1" action={failAction} />);
    await user.click(screen.getByRole("button", { name: "Add to cart" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Something went wrong. Please try again.",
    );
  });

  it("is disabled and described by its reason when not purchasable or without an action", () => {
    render(<AddToCartButton variantId="v1" disabledReason="This option is out of stock." />);
    const button = screen.getByRole("button", { name: "Add to cart" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-describedby")).toBe("add-to-cart-reason-v1");
    expect(screen.getByText("This option is out of stock.")).toBeTruthy();
  });
});
