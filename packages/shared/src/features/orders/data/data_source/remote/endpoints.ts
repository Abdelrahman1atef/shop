/** Placeholder REST paths for the future orders API. */
export const ordersEndpoints = {
  list: "/orders",
  order: (id: string) => "/orders/" + encodeURIComponent(id),
  advance: (id: string) => "/orders/" + encodeURIComponent(id) + "/stage",
  receive: (id: string) => "/orders/" + encodeURIComponent(id) + "/receipt",
} as const;
