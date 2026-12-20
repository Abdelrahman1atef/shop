/** One source for every path the three apps navigate to. */
export const routeNames = {
  customer: {
    home: "/",
    collection: (name: string) => "/" + encodeURIComponent(name),
    search: "/search",
    product: (id: string, pack = false) =>
      "/product/" + id + (pack ? "/pack" : ""),
    cart: "/cart",
    checkout: "/checkout",
    orders: "/orders",
    order: (id: string) => "/orders/" + id,
    about: "/about",
    privacy: "/privacy",
  },
  admin: {
    overview: "/",
    products: "/products",
    packages: "/packages",
    categories: "/categories",
    reviews: "/reviews",
    orders: "/orders",
    deliveryZones: "/delivery-zones",
    accounting: "/accounting",
    banners: "/banners",
    storePages: "/store-pages",
    settings: "/settings",
  },
  supplier: {
    overview: "/",
    products: "/products",
    packages: "/packages",
    categories: "/categories",
    reviews: "/reviews",
    accounting: "/accounting",
    storePages: "/store-pages",
  },
} as const;
