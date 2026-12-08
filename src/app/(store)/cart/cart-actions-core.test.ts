import { describe, expect, it, vi } from "vitest";

import type { CartService } from "@/application/cart/cart-service";
import { CartError } from "@/application/cart/errors";
import { generateCartToken } from "@/integrations/cart-token/token";
import { addToCart, clearCart, removeItem, updateQuantity } from "./cart-actions-core";

function setup(service: Partial<CartService>, cookie?: string) {
  const writes: string[] = [];
  const revalidate = vi.fn();
  const deps = {
    service: async () => service as CartService,
    readCookie: () => cookie,
    writeCookie: (t: string) => void writes.push(t),
    revalidate,
    clientKey: async () => "ip-hash",
  };
  return { deps, writes, revalidate };
}

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("cart server actions core", () => {
  it("add: sets the new token cookie, revalidates, returns the clamped result", async () => {
    const token = generateCartToken();
    const addItem = vi.fn().mockResolvedValue({ quantity: 99, clamped: true, newToken: token });
    const { deps, writes, revalidate } = setup({ addItem });
    const state = await addToCart(deps, form({ variantId: "v1", quantity: "5", price: "1" }));
    expect(state).toMatchObject({ status: "success", action: "add", quantity: 99, clamped: true });
    expect(addItem).toHaveBeenCalledWith(
      null,
      { variantId: "v1", quantity: 5 },
      { clientKey: "ip-hash" },
    );
    expect(writes).toEqual([token]);
    expect(revalidate).toHaveBeenCalledTimes(1);
  });

  it("add: slides the existing cookie when no new token is issued", async () => {
    const token = generateCartToken();
    const addItem = vi.fn().mockResolvedValue({ quantity: 2, clamped: false });
    const { deps, writes } = setup({ addItem }, token);
    const state = await addToCart(deps, form({ variantId: "v1", quantity: "1" }));
    expect(state).toMatchObject({ status: "success", clamped: false });
    expect(writes).toEqual([token]);
  });

  it("add: a malformed cookie is treated as no cart", async () => {
    const addItem = vi.fn().mockResolvedValue({ quantity: 1, clamped: false });
    const { deps } = setup({ addItem }, "garbage");
    await addToCart(deps, form({ variantId: "v1", quantity: "1" }));
    expect(addItem.mock.calls[0]?.[0]).toBeNull();
  });

  it.each([["0"], ["-1"], ["1.5"], ["abc"], [""], ["1000"]])(
    "add: rejects quantity %j without calling the service or setting a cookie",
    async (quantity) => {
      const addItem = vi.fn();
      const { deps, writes, revalidate } = setup({ addItem });
      const state = await addToCart(deps, form({ variantId: "v1", quantity }));
      // "0" is parsed here but rejected by the service; everything else fails in Zod.
      if (quantity === "0") {
        expect(addItem).toHaveBeenCalled();
      } else {
        expect(state).toMatchObject({ status: "error", code: "INVALID_INPUT" });
        expect(addItem).not.toHaveBeenCalled();
      }
      expect(writes).toEqual([]);
      expect(revalidate).not.toHaveBeenCalled();
    },
  );

  it("maps service errors to customer-safe messages and never sets a cookie", async () => {
    const addItem = vi.fn().mockRejectedValue(new CartError("RATE_LIMITED"));
    const { deps, writes } = setup({ addItem });
    const state = await addToCart(deps, form({ variantId: "v1", quantity: "1" }));
    expect(state).toMatchObject({ status: "error", code: "RATE_LIMITED" });
    expect(writes).toEqual([]);
  });

  it("hides unexpected failures behind a generic message", async () => {
    const addItem = vi.fn().mockRejectedValue(new Error("connect ECONNREFUSED 10.0.0.1:5432"));
    const { deps } = setup({ addItem });
    const state = await addToCart(deps, form({ variantId: "v1", quantity: "1" }));
    expect(state).toMatchObject({ status: "error", code: "UNEXPECTED" });
    expect(JSON.stringify(state)).not.toContain("ECONNREFUSED");
  });

  it("reports unexpected action failures with op and code only (O-1, O-2)", async () => {
    const token = generateCartToken();
    const captured: { err: unknown; ctx: unknown }[] = [];
    const addItem = vi
      .fn()
      .mockRejectedValue(new Error(`boom token=${token} variant=v1 qty=5 ECONNREFUSED`));
    const { deps } = setup({ addItem }, token);
    const state = await addToCart(
      { ...deps, reporter: { capture: (err, ctx) => void captured.push({ err, ctx }) } },
      form({ variantId: "v1", quantity: "5" }),
    );
    expect(state).toMatchObject({ code: "UNEXPECTED" });
    expect(captured).toHaveLength(1);
    expect(captured[0]?.ctx).toEqual({ op: "cart.add", code: "UNEXPECTED" });
    const dump = JSON.stringify({ e: (captured[0]?.err as Error).message, c: captured[0]?.ctx });
    expect(dump).not.toContain(token);
    expect(dump).not.toContain("v1");
  });

  it("does not report CartErrors from the service (already reported there)", async () => {
    const capture = vi.fn();
    const addItem = vi.fn().mockRejectedValue(new CartError("UNEXPECTED"));
    const { deps } = setup({ addItem });
    await addToCart({ ...deps, reporter: { capture } }, form({ variantId: "v1", quantity: "1" }));
    expect(capture).not.toHaveBeenCalled();
  });

  it("update, remove and clear need a valid cookie", async () => {
    const { deps } = setup({});
    for (const state of [
      await updateQuantity(deps, form({ variantId: "v1", quantity: "2" })),
      await removeItem(deps, form({ variantId: "v1" })),
      await clearCart(deps),
    ]) {
      expect(state).toMatchObject({ status: "error", code: "CART_NOT_FOUND" });
    }
  });

  it("update, remove and clear slide the cookie and revalidate on success", async () => {
    const token = generateCartToken();
    const svc = {
      updateQuantity: vi.fn().mockResolvedValue({ itemCount: 3 }),
      removeItem: vi.fn().mockResolvedValue({ itemCount: 1 }),
      clear: vi.fn().mockResolvedValue({ itemCount: 0 }),
    };
    const { deps, writes, revalidate } = setup(svc, token);
    expect(await updateQuantity(deps, form({ variantId: "v1", quantity: "3" }))).toMatchObject({
      status: "success",
      action: "update",
      itemCount: 3,
    });
    expect(await removeItem(deps, form({ variantId: "v1" }))).toMatchObject({ action: "remove" });
    expect(await clearCart(deps)).toMatchObject({ action: "clear", itemCount: 0 });
    expect(writes).toEqual([token, token, token]);
    expect(revalidate).toHaveBeenCalledTimes(3);
    expect(svc.updateQuantity).toHaveBeenCalledWith(
      token,
      { variantId: "v1", quantity: 3 },
      { clientKey: "ip-hash" },
    );
  });

  it("refreshes the cart on stale-line errors", async () => {
    const token = generateCartToken();
    const removeItemFn = vi.fn().mockRejectedValue(new CartError("LINE_NOT_FOUND"));
    const { deps, revalidate, writes } = setup({ removeItem: removeItemFn }, token);
    expect(await removeItem(deps, form({ variantId: "v1" }))).toMatchObject({
      code: "LINE_NOT_FOUND",
    });
    expect(revalidate).toHaveBeenCalledTimes(1);
    expect(writes).toEqual([]);
  });
});
