/** Placeholder REST paths for the future server cart. */
export const cartEndpoints = {
  cart: "/cart",
  line: (key: string) => "/cart/lines/" + encodeURIComponent(key),
} as const;
