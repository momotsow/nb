// Cart cookie constants. The application layer never touches cookies(); the app layer does.
export const CART_COOKIE_NAME = "nb_cart";
export const CART_COOKIE_MAX_AGE_SECONDS = 2_592_000; // 30 days

export interface CartCookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge: number;
}

/** `secure` is disabled only outside production (local http dev). */
export function cartCookieOptions(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): CartCookieOptions {
  return {
    httpOnly: true,
    secure: nodeEnv === "production",
    sameSite: "lax",
    path: "/",
    maxAge: CART_COOKIE_MAX_AGE_SECONDS,
  };
}
