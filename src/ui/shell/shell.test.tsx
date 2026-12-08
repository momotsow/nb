// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { renderInTheme, themes } from "../test-utils";
import { CartBadge } from "../cart/CartBadge";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { SkipLink } from "./SkipLink";

afterEach(cleanup);

const Shell = () => (
  <>
    <SkipLink />
    <Header />
    <main id="main">
      <h1>Page</h1>
    </main>
    <Footer />
  </>
);

describe.each(themes)("shell axe in %s theme", (theme) => {
  it("has no violations", async () => {
    const { violations } = await renderInTheme(<Shell />, theme);
    expect(violations).toEqual([]);
  });
});

describe("shell", () => {
  it("skip link is the first tab stop and targets main", async () => {
    const user = userEvent.setup();
    render(<Shell />);
    await user.tab();
    const link = screen.getByRole("link", { name: "Skip to main content" });
    expect(link).toBe(document.activeElement);
    expect(link.getAttribute("href")).toBe("#main");
    expect(document.getElementById("main")).not.toBeNull();
  });

  it("renders the cart badge link with an accessible count", () => {
    render(<Header cartSlot={<CartBadge count={3} />} />);
    const link = screen.getByRole("link", { name: "Cart, 3 items" });
    expect(link.getAttribute("href")).toBe("/cart");
  });

  it("names the cart link without a count when unknown or empty", () => {
    const { rerender } = render(<CartBadge count={null} />);
    expect(screen.getByRole("link", { name: "Cart" })).toBeTruthy();
    rerender(<CartBadge count={0} />);
    expect(screen.getByRole("link", { name: "Cart, empty" })).toBeTruthy();
    rerender(<CartBadge count={1} />);
    expect(screen.getByRole("link", { name: "Cart, 1 item" })).toBeTruthy();
  });

  it("exposes banner, navigation and contentinfo landmarks", () => {
    render(<Shell />);
    expect(screen.getByRole("banner")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeTruthy();
    expect(screen.getByRole("contentinfo")).toBeTruthy();
  });
});
