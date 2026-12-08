import { createHash, randomBytes } from "node:crypto";

import { z } from "zod";

// Opaque cart token: 32 random bytes, base64url (43 chars). Only sha256(token) is stored.
export const CART_TOKEN_BYTES = 32;

export const cartTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Invalid cart token");

export type CartToken = z.infer<typeof cartTokenSchema>;

export function generateCartToken(): CartToken {
  return randomBytes(CART_TOKEN_BYTES).toString("base64url");
}

/** Validates the token format, then returns its hex SHA-256 digest. Throws on malformed input. */
export function hashCartToken(token: string): string {
  const valid = cartTokenSchema.parse(token);
  return createHash("sha256").update(valid).digest("hex");
}

/** Returns the token if well-formed, otherwise null (for untrusted cookie values). */
export function parseCartToken(value: unknown): CartToken | null {
  const r = cartTokenSchema.safeParse(value);
  return r.success ? r.data : null;
}
