# The route map

Three apps, one origin, three paths. This is the list of every route that exists, so that nobody
goes looking for one that does not.

**Basis.** The paths are main's (`45cd887`). Two rows carry a note about the marketplace model,
and they say so.

## One origin, three paths

| Path | App | Folder |
| --- | --- | --- |
| `/` | Storefront | `apps/customer-web` |
| `/admin/` | Super admin | `apps/admin-web` |
| `/supplier/` | Supplier portal | `apps/supplier-web` |

Each app sets its own `base` in its `vite.config.ts` (`/`, `/admin/`, `/supplier/`), and
`npm run dev` and `npm run preview` put all three behind `http://localhost:5170`: the proxy in
`scripts/app_servers.mjs` routes by prefix, and `scripts/serve-all.mjs` starts it. On its own, an
app still runs at its own prefix on its own port: 5173, 5174, 5175.

Routing is a **hash router** (`createHashRouter` in
`packages/core/src/router/app_router.tsx`), so a route reads as
`http://localhost:5170/admin/#/products` and the same links work from any static host without a
rewrite. Legacy links written without the leading slash (`#Wishlist`, `#Instruments`, `#search`)
are rewritten to `#/...` before the router reads them, so old deep links still land.

`packages/core/src/router/route_names.ts` is the single list of paths. A screen navigates through
`routeNames`, not with a hand-written string, so a path changes in one place.

## Storefront (`apps/customer-web`)

Composed in `apps/customer-web/src/router.tsx` under `StoreLayout`.

| Path | Screen | Source |
| --- | --- | --- |
| `/` | Home | `features/home/router/home_routes.tsx` |
| `/search` | Search results | `features/catalog/router/catalog_routes.tsx` |
| `/:collection` | One grid for a category, a collection or the wishlist | `views/CollectionRouteView.tsx` |
| `/product/:id` | Product details, with its options and packs | `features/product-details/router/product_details_routes.tsx` |
| `/product/:id/:format` | The same product opened on a pack (`pack`) | same file |
| `/cart` | Cart | `features/cart/router/cart_routes.tsx` |
| `/checkout` | Checkout | `features/checkout/router/checkout_routes.tsx` |
| `/orders` | The customer's orders | `packages/shared/src/features/orders/router/orders_routes.tsx` |
| `/orders/:id` | One order, with its items and its stage | same file |
| `/about`, `/privacy` | Store pages | `packages/shared/src/features/store-pages/router/store_pages_public_routes.tsx` |
| `/returns`, `/delivery` | Return policy and delivery time, the same page screen, editable in the admin and the supplier portal | same file |
| anything else | Not found | `views/NotFoundView.tsx` |

`/:collection` is one route for several scopes. A single segment is a category id, one of the
collection names (`Shop all`, `Best sellers`, `New arrivals`, `Packages`, `Offers`), or
`Wishlist`. A name that is not known shows the storefront's not-found page; a `cat-...` id that no
longer exists redirects to `/` rather than showing an empty grid.

The product editor is **not** a route. It is a dialog rendered by the products, packages and
overview views.

## Super admin (`apps/admin-web`)

Composed in `apps/admin-web/src/router.tsx` under `AdminWorkspaceLayout`.

| Path | Screen | Source |
| --- | --- | --- |
| `/` | Overview | `packages/shared/src/features/products/router/products_routes.tsx` |
| `/products` | Products and pricing | same file |
| `/packages` | Packages and promotions | same file |
| `/categories` | Categories | `.../categories/router/categories_routes.tsx` |
| `/reviews` | Review queue | `apps/admin-web/src/router.tsx` |
| `/orders` | Order board | `.../orders/router/orders_routes.tsx` |
| `/delivery-zones` | Delivery zones and fees | `apps/admin-web/src/features/delivery-zones/router/delivery_zones_routes.tsx` |
| `/accounting` | Accounting | `.../accounting/router/accounting_routes.tsx` |
| `/banners` | Banner editor | `.../store-pages/router/store_pages_admin_routes.tsx` |
| `/home` | Home page composer: which rows show, their order, headings, sizes and picks | `apps/admin-web/src/features/home-page/router/home_page_routes.tsx` |
| `/suppliers` | Supplier registry and the terms each supplier publishes | `apps/admin-web/src/features/suppliers/router/suppliers_routes.tsx` |
| `/store-pages` | Store page editor | same file |
| `/settings` | Settings: the submission and review switches, the multi-supplier cart switch, the migration review queue and a damaged-snapshot notice when one was kept | `apps/admin-web/src/features/settings/router/settings_routes.tsx` |
| anything else | Overview | `apps/admin-web/src/router.tsx` |

## Supplier portal (`apps/supplier-web`)

Composed in `apps/supplier-web/src/router.tsx` under `SupplierWorkspaceLayout`.

| Path | Screen | Source |
| --- | --- | --- |
| `/` | Overview | `packages/shared/src/features/products/router/products_routes.tsx` |
| `/products` | Own products | same file |
| `/packages` | Own packages | same file |
| `/categories` | Category feedback | `apps/supplier-web/src/views/SupplierCategoriesView.tsx` |
| `/reviews` | Review feedback | `apps/supplier-web/src/router.tsx` |
| `/accounting` | Own accounting | `.../accounting/router/accounting_routes.tsx` |
| anything else | Overview | `apps/supplier-web/src/router.tsx` |

The supplier portal has no `settings`, no `delivery-zones` and, since 21 December 2026, no
`store-pages`: the store pages editor and the banner editor are the admin's. A supplier that
submitted a page or category change still reads the admin's decision on its `/reviews` screen,
which lists every change it submitted. A supplier sees only its own listings, its own accounting
lines and its own shipments, because the supplier-scoped commands refuse another supplier's work:
the return and return-status commands check that the shipment belongs to the acting supplier
before they touch it.

## What is gone

The `#/market` namespace and everything under it (`#/market/item/...`, `#/market/cart`,
`#/market/again`, `#/market/suppliers/...`, the supplier desk and the admin desk routes) was
removed on 20 December 2026 with the marketplace preview. There is no redirect: a redirect would
itself be a `#/market` route. An old bookmark lands on whatever the app shows for a path it does
not know: the storefront's not-found page, or the staff overview.
[marketplace-preview.md](marketplace-preview.md) records the removal.

## Adding a route

1. Add the path to `routeNames` in `packages/core/src/router/route_names.ts`.
2. Add a `<feature>_routes.tsx` in the feature's `router/` folder that exports a `RouteObject[]`
   (a factory taking `role` when the same screen serves both staff apps).
3. Spread it in the app's `router.tsx` inside the layout. A feature used by one app stays in that
   app; the moment a second app needs it, it moves to `packages/shared/src/features`.
4. Run `npm run boundaries`, `npm test` and `npm run bundle-check`. The customer bundle must not
   grow a staff screen, and `tests/architecture.test.ts` walks the imports.
