// Cart persistence. Only this module touches Prisma for carts. Raw SQL is parameterised via
// tagged templates; no string concatenation of input.
import { randomUUID } from "node:crypto";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import {
  CART_TTL_MS,
  type AddItemResult,
  type CartData,
  type CartItemRow,
  type CartRow,
} from "./types";

const MAX_QTY = 99;
const DEFAULT_PURGE_LIMIT = 100;

const expiryFrom = (now: Date) => new Date(now.getTime() + CART_TTL_MS);

type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

/**
 * Slides expiry and takes a row lock on the cart. The lock serialises mutations on one cart
 * so the previous quantity read in the upsert is reliable (needed for the `clamped` flag).
 * Returns false when the cart no longer exists.
 */
async function touchCart(tx: Tx, cartId: string, now: Date): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    UPDATE "Cart"
    SET "expiresAt" = ${expiryFrom(now)}, "updatedAt" = ${now}
    WHERE "id" = ${cartId}
    RETURNING "id"`;
  return rows.length > 0;
}

export function buildCartData(db: PrismaClient): CartData {
  return {
    async findByTokenHash(tokenHash, now = new Date()): Promise<CartRow | null> {
      return db.cart.findFirst({
        where: { tokenHash, expiresAt: { gt: now } },
        select: { id: true, expiresAt: true },
      });
    },

    async create({ tokenHash, now = new Date() }): Promise<CartRow> {
      return db.cart.create({
        data: { tokenHash, createdAt: now, updatedAt: now, expiresAt: expiryFrom(now) },
        select: { id: true, expiresAt: true },
      });
    },

    async listItems(cartId): Promise<CartItemRow[]> {
      return db.cartItem.findMany({
        where: { cartId },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: { variantId: true, quantity: true, lastSeenPriceCents: true },
      });
    },

    async countItems(cartId): Promise<number> {
      const agg = await db.cartItem.aggregate({ where: { cartId }, _sum: { quantity: true } });
      return agg._sum.quantity ?? 0;
    },

    async addItem({ cartId, variantId, quantity, priceCents, now = new Date() }) {
      return db.$transaction(async (tx): Promise<AddItemResult> => {
        if (!(await touchCart(tx, cartId, now))) throw new Error("CART_NOT_FOUND");
        // Single atomic statement. `prev` is read under the cart lock taken above. Note that
        // RETURNING sees the post-update row, so `clamped` is derived from `prev`.
        const rows = await tx.$queryRaw<{ quantity: number; clamped: boolean }[]>`
          WITH prev AS (
            SELECT "quantity" FROM "CartItem"
            WHERE "cartId" = ${cartId} AND "variantId" = ${variantId}
          ),
          up AS (
            INSERT INTO "CartItem"("id", "cartId", "variantId", "quantity", "lastSeenPriceCents")
            VALUES (${randomUUID()}, ${cartId}, ${variantId}, LEAST(${quantity}::int, ${MAX_QTY}::int), ${priceCents})
            ON CONFLICT ("cartId", "variantId")
            DO UPDATE SET "quantity" = LEAST("CartItem"."quantity" + EXCLUDED."quantity", ${MAX_QTY}::int),
                          "lastSeenPriceCents" = EXCLUDED."lastSeenPriceCents"
            RETURNING "quantity"
          )
          SELECT up."quantity" AS "quantity",
                 (COALESCE((SELECT p."quantity" FROM prev p), 0) + ${quantity}::int > ${MAX_QTY}::int) AS "clamped"
          FROM up`;
        const row = rows[0];
        if (!row) throw new Error("ADD_FAILED");
        return { quantity: row.quantity, clamped: row.clamped };
      });
    },

    async updateQuantity({ cartId, variantId, quantity, priceCents, now = new Date() }) {
      return db.$transaction(async (tx) => {
        if (!(await touchCart(tx, cartId, now))) return null;
        const rows = await tx.$queryRaw<{ quantity: number }[]>`
          UPDATE "CartItem"
          SET "quantity" = ${quantity}, "lastSeenPriceCents" = ${priceCents}
          WHERE "cartId" = ${cartId} AND "variantId" = ${variantId}
          RETURNING "quantity"`;
        return rows[0] ? { quantity: rows[0].quantity } : null;
      });
    },

    async deleteLine({ cartId, variantId, now = new Date() }) {
      return db.$transaction(async (tx) => {
        if (!(await touchCart(tx, cartId, now))) return false;
        const r = await tx.cartItem.deleteMany({ where: { cartId, variantId } });
        return r.count > 0;
      });
    },

    async clear({ cartId, now = new Date() }) {
      return db.$transaction(async (tx) => {
        if (!(await touchCart(tx, cartId, now))) return 0;
        const r = await tx.cartItem.deleteMany({ where: { cartId } });
        return r.count;
      });
    },

    async extendExpiry(cartId, now = new Date()) {
      await db.cart.updateMany({
        where: { id: cartId },
        data: { expiresAt: expiryFrom(now), updatedAt: now },
      });
    },

    async purgeExpired({ now = new Date(), limit = DEFAULT_PURGE_LIMIT } = {}) {
      // Bounded delete; CartItem rows go with their cart (ON DELETE CASCADE).
      return db.$executeRaw`
        DELETE FROM "Cart"
        WHERE "id" IN (
          SELECT "id" FROM "Cart" WHERE "expiresAt" <= ${now} ORDER BY "expiresAt" ASC LIMIT ${limit}
        )`;
    },
  };
}

export function createCartData(options: { connectionString: string }): CartData {
  const adapter = new PrismaPg({ connectionString: options.connectionString });
  return buildCartData(new PrismaClient({ adapter }));
}
