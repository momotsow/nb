import { describe, expect, it } from "vitest";

import type { CartData, CartItemRow, CartRow } from "@/data/cart/types";
import { addQuantity } from "@/domain/cart/cart";
import { generateCartToken, hashCartToken } from "@/integrations/cart-token/token";
import type { RateLimiter } from "@/integrations/ratelimit/rate-limiter";
import type { CartVariantFacts } from "../catalogue/views";
import { createCartService, type CartCatalogue } from "./cart-service";
import { isCartError, type CartErrorCode } from "./errors";

const NOW = new Date("2026-03-01T00:00:00Z");

/** In-memory CartData with the same observable semantics as the Postgres adapter. */
function fakeData() {
  const carts = new Map<string, CartRow & { tokenHash: string }>();
  const items = new Map<string, Map<string, CartItemRow>>();
  let seq = 0;
  const data: CartData = {
    async findByTokenHash(h, now = NOW) {
      const c = [...carts.values()].find((x) => x.tokenHash === h && x.expiresAt > now);
      return c ? { id: c.id, expiresAt: c.expiresAt } : null;
    },
    async create({ tokenHash }) {
      const row = { id: `c${++seq}`, tokenHash, expiresAt: new Date(NOW.getTime() + 86_400_000) };
      carts.set(row.id, row);
      items.set(row.id, new Map());
      return { id: row.id, expiresAt: row.expiresAt };
    },
    async listItems(id) {
      return [...(items.get(id)?.values() ?? [])];
    },
    async countItems(id) {
      return [...(items.get(id)?.values() ?? [])].reduce((n, i) => n + i.quantity, 0);
    },
    async addItem({ cartId, variantId, quantity, priceCents }) {
      const lines = items.get(cartId)!;
      const prev = lines.get(variantId)?.quantity ?? 0;
      const r = addQuantity(prev, quantity);
      lines.set(variantId, { variantId, quantity: r.quantity, lastSeenPriceCents: priceCents });
      return r;
    },
    async updateQuantity({ cartId, variantId, quantity, priceCents }) {
      const lines = items.get(cartId)!;
      if (!lines.has(variantId)) return null;
      lines.set(variantId, { variantId, quantity, lastSeenPriceCents: priceCents });
      return { quantity };
    },
    async deleteLine({ cartId, variantId }) {
      return items.get(cartId)!.delete(variantId);
    },
    async clear({ cartId }) {
      const n = items.get(cartId)!.size;
      items.get(cartId)!.clear();
      return n;
    },
    async extendExpiry() {},
    async purgeExpired() {
      return 0;
    },
  };
  return { data, carts, items };
}

const facts = (id: string, over: Partial<CartVariantFacts> = {}): CartVariantFacts => ({
  variantId: id,
  productId: `p-${id}`,
  productName: `Product ${id}`,
  variantName: `Variant ${id}`,
  priceCents: 1000,
  availability: "IN_STOCK",
  isPurchasable: true,
  hero: null,
  ...over,
});

function setup(catalogueFacts: Record<string, CartVariantFacts>, allow = true) {
  const store = fakeData();
  const catalogueState = { ...catalogueFacts };
  const catalogue: CartCatalogue = {
    async getVariantsForCart(ids) {
      return ids.flatMap((id) => (catalogueState[id] ? [catalogueState[id]] : []));
    },
  };
  const limiter: RateLimiter = { check: async () => ({ allowed: allow }) };
  const service = createCartService({
    data: store.data,
    catalogue,
    rateLimiter: limiter,
    now: () => NOW,
  });
  return { service, catalogueState, ...store };
}

async function codeOf(p: Promise<unknown>): Promise<CartErrorCode | "NO_ERROR" | "NOT_CART_ERROR"> {
  try {
    await p;
    return "NO_ERROR";
  } catch (e) {
    return isCartError(e) ? e.code : "NOT_CART_ERROR";
  }
}

describe("getCart (T-2)", () => {
  it("returns an empty cart for null, malformed, and unknown tokens", async () => {
    const { service } = setup({});
    for (const t of [null, "short", generateCartToken()]) {
      const v = await service.getCart(t);
      expect(v).toMatchObject({ lines: [], subtotalCents: 0, itemCount: 0, currency: "ZAR" });
    }
  });

  it("uses current catalogue price at read time and flags price updates", async () => {
    const { service, catalogueState } = setup({ a: facts("a", { priceCents: 1000 }) });
    const { newToken } = await service.addItem(null, { variantId: "a", quantity: 2 });
    catalogueState.a = facts("a", { priceCents: 1500 });
    const v = await service.getCart(newToken!);
    expect(v.lines[0]).toMatchObject({
      unitPriceCents: 1500,
      lineSubtotalCents: 3000,
      priceUpdated: true,
    });
    expect(v.anyPriceUpdated).toBe(true);
    expect(v.subtotalCents).toBe(3000);
  });

  it("keeps unavailable lines flagged and excludes them from the subtotal", async () => {
    const { service, catalogueState } = setup({
      a: facts("a", { priceCents: 1000 }),
      b: facts("b", { priceCents: 500 }),
    });
    const { newToken } = await service.addItem(null, { variantId: "a", quantity: 1 });
    await service.addItem(newToken!, { variantId: "b", quantity: 3 });
    catalogueState.b = facts("b", {
      priceCents: 500,
      availability: "OUT_OF_STOCK",
      isPurchasable: false,
    });
    const v = await service.getCart(newToken!);
    expect(v.lineCount).toBe(2);
    expect(v.itemCount).toBe(4);
    expect(v.anyUnavailable).toBe(true);
    expect(v.lines.find((l) => l.variantId === "b")?.unavailable).toBe(true);
    expect(v.subtotalCents).toBe(1000);
  });

  it("shows a hard-deleted variant as an unavailable line instead of dropping it", async () => {
    const { service, catalogueState } = setup({ a: facts("a") });
    const { newToken } = await service.addItem(null, { variantId: "a", quantity: 1 });
    delete catalogueState.a;
    const v = await service.getCart(newToken!);
    expect(v.lines).toHaveLength(1);
    expect(v.lines[0]).toMatchObject({ unavailable: true, productId: null, lineSubtotalCents: 0 });
    expect(v.subtotalCents).toBe(0);
  });

  it("never exposes token, cart id or the stored price baseline", async () => {
    const { service } = setup({ a: facts("a") });
    const { newToken } = await service.addItem(null, { variantId: "a", quantity: 1 });
    const json = JSON.stringify(await service.getCart(newToken!));
    expect(json).not.toContain(newToken!);
    expect(json).not.toContain("lastSeen");
    expect(json).not.toContain("tokenHash");
  });
});

describe("addItem", () => {
  it("creates a cart and returns a token only on first add; stores only the hash", async () => {
    const { service, carts } = setup({ a: facts("a") });
    const first = await service.addItem(null, { variantId: "a", quantity: 1 });
    expect(first.newToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect([...carts.values()][0]!.tokenHash).toBe(hashCartToken(first.newToken!));
    const second = await service.addItem(first.newToken!, { variantId: "a", quantity: 1 });
    expect(second.newToken).toBeUndefined();
    expect(second.quantity).toBe(2);
  });

  it("clamps at 99 and reports clamped", async () => {
    const { service } = setup({ a: facts("a") });
    const { newToken } = await service.addItem(null, { variantId: "a", quantity: 98 });
    const r = await service.addItem(newToken!, { variantId: "a", quantity: 5 });
    expect(r).toMatchObject({ quantity: 99, clamped: true });
  });

  it("treats a well-formed but unknown token as no cart and issues a new token", async () => {
    const { service } = setup({ a: facts("a") });
    const r = await service.addItem(generateCartToken(), { variantId: "a", quantity: 1 });
    expect(r.newToken).toBeDefined();
  });
});

describe("security and validation (T-7, V-1..V-3)", () => {
  const bad = [-1, 0, 100, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "2", null, undefined, 1e21];

  it.each(bad.map((q) => [String(q), q]))("rejects quantity %s", async (_l, q) => {
    const { service } = setup({ a: facts("a") });
    expect(await codeOf(service.addItem(null, { variantId: "a", quantity: q as number }))).toBe(
      "INVALID_INPUT",
    );
  });

  it("rejects quantity on update the same way", async () => {
    const { service } = setup({ a: facts("a") });
    const { newToken } = await service.addItem(null, { variantId: "a", quantity: 1 });
    expect(await codeOf(service.updateQuantity(newToken!, { variantId: "a", quantity: 0 }))).toBe(
      "INVALID_INPUT",
    );
  });

  it("ignores a tampered client price; stored baseline is the catalogue price", async () => {
    const { service, items } = setup({ a: facts("a", { priceCents: 1000 }) });
    const tampered = { variantId: "a", quantity: 1, priceCents: 1 } as unknown as {
      variantId: string;
      quantity: number;
    };
    const { newToken } = await service.addItem(null, tampered);
    expect([...items.values()][0]!.get("a")!.lastSeenPriceCents).toBe(1000);
    expect((await service.getCart(newToken!)).subtotalCents).toBe(1000);
  });

  it("rejects forged variant ids and non-purchasable variants", async () => {
    const { service } = setup({
      out: facts("out", { isPurchasable: false, availability: "OUT_OF_STOCK" }),
    });
    expect(await codeOf(service.addItem(null, { variantId: "forged", quantity: 1 }))).toBe(
      "VARIANT_NOT_FOUND",
    );
    expect(await codeOf(service.addItem(null, { variantId: "out", quantity: 1 }))).toBe(
      "NOT_PURCHASABLE",
    );
    expect(await codeOf(service.addItem(null, { variantId: "", quantity: 1 }))).toBe(
      "INVALID_INPUT",
    );
  });

  it("malformed tokens never reach the data layer on mutations", async () => {
    const { service } = setup({ a: facts("a") });
    expect(
      await codeOf(service.updateQuantity("not-a-token", { variantId: "a", quantity: 1 })),
    ).toBe("CART_NOT_FOUND");
    expect(await codeOf(service.removeItem("' OR 1=1 --", "a"))).toBe("CART_NOT_FOUND");
  });

  it("one cart's token cannot touch another cart's lines", async () => {
    const { service } = setup({ a: facts("a") });
    const one = await service.addItem(null, { variantId: "a", quantity: 1 });
    const two = await service.addItem(null, { variantId: "a", quantity: 1 });
    await service.removeItem(one.newToken!, "a");
    expect((await service.getCart(two.newToken!)).itemCount).toBe(1);
    expect((await service.getCart(generateCartToken())).itemCount).toBe(0);
  });

  it("fails closed with RATE_LIMITED, including when the limiter throws", async () => {
    const denied = setup({ a: facts("a") }, false);
    const t = generateCartToken();
    expect(await codeOf(denied.service.addItem(t, { variantId: "a", quantity: 1 }))).toBe(
      "RATE_LIMITED",
    );
    const store = fakeData();
    const service = createCartService({
      data: store.data,
      catalogue: { getVariantsForCart: async () => [facts("a")] },
      rateLimiter: {
        check: async () => {
          throw new Error("db down");
        },
      },
      now: () => NOW,
    });
    expect(
      await codeOf(
        service.addItem(generateCartToken(), { variantId: "a", quantity: 1 }, { clientKey: "ip" }),
      ),
    ).toBe("RATE_LIMITED");
  });

  it("maps unexpected failures to UNEXPECTED without leaking internals", async () => {
    const service = createCartService({
      data: fakeData().data,
      catalogue: {
        getVariantsForCart: async () => {
          throw new Error("secret connection string");
        },
      },
      rateLimiter: { check: async () => ({ allowed: true }) },
      now: () => NOW,
    });
    try {
      await service.addItem(null, { variantId: "a", quantity: 1 });
      expect.unreachable();
    } catch (e) {
      expect(isCartError(e) && e.code).toBe("UNEXPECTED");
      expect((e as Error).message).not.toContain("secret");
    }
  });
});

describe("update, remove, clear, count", () => {
  it("updates quantity and re-baselines the price", async () => {
    const { service, catalogueState } = setup({ a: facts("a", { priceCents: 1000 }) });
    const { newToken } = await service.addItem(null, { variantId: "a", quantity: 1 });
    catalogueState.a = facts("a", { priceCents: 1200 });
    expect(await service.updateQuantity(newToken!, { variantId: "a", quantity: 5 })).toEqual({
      itemCount: 5,
    });
    const v = await service.getCart(newToken!);
    expect(v.lines[0]).toMatchObject({ quantity: 5, priceUpdated: false });
  });

  it("reports LINE_NOT_FOUND for missing lines and CART_NOT_FOUND for unknown carts", async () => {
    const { service } = setup({ a: facts("a"), b: facts("b") });
    const { newToken } = await service.addItem(null, { variantId: "a", quantity: 1 });
    expect(await codeOf(service.updateQuantity(newToken!, { variantId: "b", quantity: 1 }))).toBe(
      "LINE_NOT_FOUND",
    );
    expect(await codeOf(service.removeItem(newToken!, "b"))).toBe("LINE_NOT_FOUND");
    expect(await codeOf(service.clear(generateCartToken()))).toBe("CART_NOT_FOUND");
  });

  it("removes an unavailable line and clears the cart", async () => {
    const { service, catalogueState } = setup({ a: facts("a"), b: facts("b") });
    const { newToken } = await service.addItem(null, { variantId: "a", quantity: 1 });
    await service.addItem(newToken!, { variantId: "b", quantity: 2 });
    catalogueState.a = facts("a", { isPurchasable: false, availability: "OUT_OF_STOCK" });
    expect(await service.removeItem(newToken!, "a")).toEqual({ itemCount: 2 });
    expect(await service.getItemCount(newToken!)).toBe(2);
    expect(await service.clear(newToken!)).toEqual({ itemCount: 0 });
    expect(await service.getItemCount(newToken!)).toBe(0);
    expect(await service.getItemCount(null)).toBe(0);
  });
});

describe("analytics emission (AN-1..AN-4, T-8)", () => {
  function tracked(catalogueFacts: Record<string, CartVariantFacts>) {
    const calls: Array<[string, unknown]> = [];
    const store = fakeData();
    const service = createCartService({
      data: store.data,
      catalogue: {
        getVariantsForCart: async (ids) =>
          ids.flatMap((id) => (catalogueFacts[id] ? [catalogueFacts[id]] : [])),
      },
      rateLimiter: { check: async () => ({ allowed: true }) },
      now: () => NOW,
      analytics: { track: (name, props) => void calls.push([name, props]) },
    });
    return { service, calls };
  }

  it("emits only id, count and flag payloads for each successful mutation and view", async () => {
    const { service, calls } = tracked({ a: facts("a") });
    const { newToken } = await service.addItem(null, { variantId: "a", quantity: 98 });
    await service.addItem(newToken!, { variantId: "a", quantity: 5 });
    await service.updateQuantity(newToken!, { variantId: "a", quantity: 3 });
    await service.getCart(newToken!);
    await service.removeItem(newToken!, "a");
    await service.getCart(newToken!); // empty: no cart_viewed
    expect(calls).toEqual([
      ["add_to_cart", { variantId: "a", quantity: 98, clamped: false }],
      ["add_to_cart", { variantId: "a", quantity: 99, clamped: true }],
      ["cart_quantity_updated", { variantId: "a", quantity: 3 }],
      ["cart_viewed", { lineCount: 1, hasUnavailable: false, anyPriceUpdated: false }],
      ["remove_from_cart", { variantId: "a" }],
    ]);
    const json = JSON.stringify(calls);
    expect(json).not.toContain(newToken!);
    expect(json).not.toMatch(/cents|unitPrice|token|cartId/i);
  });

  it("emits nothing on failed mutations and survives a throwing provider", async () => {
    const { service, calls } = tracked({ a: facts("a") });
    expect(await codeOf(service.addItem(null, { variantId: "a", quantity: 0 }))).toBe(
      "INVALID_INPUT",
    );
    expect(await codeOf(service.removeItem(generateCartToken(), "a"))).toBe("CART_NOT_FOUND");
    expect(calls).toEqual([]);

    const throwing = createCartService({
      data: fakeData().data,
      catalogue: { getVariantsForCart: async () => [facts("a")] },
      rateLimiter: { check: async () => ({ allowed: true }) },
      now: () => NOW,
      analytics: {
        track: () => {
          throw new Error("boom");
        },
      },
    });
    expect((await throwing.addItem(null, { variantId: "a", quantity: 1 })).quantity).toBe(1);
  });
});
