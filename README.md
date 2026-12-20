# Kelancare

A dental supply store demo as three independent React applications, built from one npm
workspaces monorepo: a customer storefront, a super-admin dashboard and a supplier portal.
Everything runs on local sample data in the browser; there is no backend.

## Applications

| App | Folder | What it does |
| --- | --- | --- |
| Customer | `apps/customer-web` | Browse collections, search, product options and packs, cart, checkout with delivery zones, orders, store pages, wishlist |
| Super admin | `apps/admin-web` | Store overview, products and pricing, categories, review queue, orders, delivery zones, accounting, banners, store pages, settings |
| Supplier | `apps/supplier-web` | Supplier overview, own products and packs, categories, review feedback, accounting, store pages |

Each app is its own Vite project with its own `package.json`, `index.html`, router, entry
point and build output. Nothing from one app can reach another: a customer bundle never
contains admin or supplier screens.

## Layout

```
apps/
  customer-web/   src/{main,App,providers,router}.tsx, layout/, views/, styles/, features/
  admin-web/      same shape, plus its own features/
  supplier-web/   same shape
packages/
  core/           http, result, query, router, theme, ui, utils, i18n, config, validation
  shared/         domain, data, state, di, presentation, and the features used by 2+ apps
```

Features are vertical slices with the same internal structure everywhere:

```
features/<name>/
  data/          data_source/{<x>_data_source.ts, local/, remote/(<x>_remote_data_source.ts, endpoints.ts)}, model/{requests,responses,enums}, repo/{<x>_repository.ts,<x>_repository_impl.ts}
  state/         <x>_store.ts (zustand), <x>_states.ts (loading | success | error union)
  di/            <x>_di.tsx (React context composition root)
  router/        <x>_routes.tsx, <x>_router.tsx
  presentation/  views/, sections/, widgets/
```

A feature used by exactly one app lives in that app under `src/features`. A feature used by
two or more apps lives in `packages/shared/src/features`, and every app that needs it imports
it by package name.

## Stack

React 19, Vite 8, TypeScript 6, React Router 7 (hash router, so links work on any static
host), Zustand for screen state, TanStack Query for repository reads, axios behind the
`ApiConsumer` interface, neverthrow `Result` at every repository boundary, zod for runtime
validation, react-i18next for Arabic and English.

## Architecture rules, enforced

- `apps/*` may import `@shop/core`, `@shop/shared` and its own files. Never another app.
- `packages/*` may never import an app.
- No feature imports another feature. Cross-feature needs go to `packages/shared`.
- `core` imports nothing above itself.
- A View is layout, a Section talks to the store, a Widget is presentation only.
- No direct `fetch` outside `packages/core/src/http`.

Three checks keep this honest:

| Command | What it proves |
| --- | --- |
| `npm run boundaries` | No app imports another app, no package imports an app, no relative import escapes a workspace |
| `npm test` | `tests/architecture.test.ts` walks every import, re-export and cycle against the layer matrix; the rest of the suite drives the three apps |
| `npm run bundle-check` | After a build, the customer bundle carries no admin or supplier screens |

The acceptance tests in `tests/` intentionally import all three apps: they are not shipped in
any bundle, and `scripts/check-boundaries.mjs` documents that exemption.

## Commands

```bash
npm ci            # install every workspace
npm run dev       # all three apps on http://localhost:5170
npm run build     # builds each app into its own dist/
npm run preview   # serves the built apps on http://localhost:5170
npm run typecheck # every workspace plus the tests
npm test          # full suite
npm run verify    # typecheck + boundaries + tests + builds + bundle isolation + app paths
```

One origin, three paths: `/` is the storefront, `/admin/` the super admin, `/supplier/` the
supplier portal. Each app sets its own `base` in `vite.config.ts`, and `npm run dev` /
`npm run preview` put all three behind `http://localhost:5170` (`scripts/serve-all.mjs`), so
the app switcher in the header works in development and in a built deployment. `npm run
app-paths` checks it: it loads each path, follows the first module the page loads, and fails
unless that asset belongs to the app serving it.

A single app can still run on its own, at its own path prefix:

```bash
npm run dev --workspace @shop/customer-web -- --port 5173 --strictPort   # http://localhost:5173/
npm run dev --workspace @shop/admin-web -- --port 5174 --strictPort      # http://localhost:5174/admin/
npm run dev --workspace @shop/supplier-web -- --port 5175 --strictPort  # http://localhost:5175/supplier/
```

## Start with a double-click

On Windows, double-click `START_DEV.bat` in the repository root. It checks for Node.js and npm, installs dependencies when `node_modules` is missing or older than `package-lock.json`, starts `npm run dev` in a separate window unless the expected app is already responding on port 5170, waits up to 30 seconds for the server, then opens the customer, admin, and supplier apps in your default browser. If another service is using port 5170, close it and run the script again. If startup times out, the server window stays open with the error output; fix the issue there and run the script again.

If the app starts but every import fails to resolve (`Failed to run dependency scan`, or `Failed to resolve import "@shop/core/..."`), the root `node_modules` predates the npm-workspaces restructure and has no `@shop/core`, `@shop/shared`, `react-router`, `zustand` or `@tanstack/react-query`. Run `npm install` in the repository root, or `npm ci` to rebuild the tree from the lockfile, and start again. The launcher reports that state as `Dev server startup failed: <app> cannot resolve its imports: ...` and does not open the apps.

## Demo behaviour

- All three apps share one local sample store in `localStorage` (`dentora.demo.v1`), so a
  supplier submission appears in the admin review queue and then on the storefront.
- Arabic and English, RTL and LTR, light and dark mode, three accent colours.
- Money is integer piastres in storage and EGP in the UI. Delivery zones, fees and saved
  addresses live in the same sample store.
- **Marketplace preview** (`#/market` in any app) opens a separate connected design prototype
  with its own sample data. It is deliberately outside the app router and keeps its own
  storage key.
- Admin → Settings → **Reset demo data** restores the sample catalog, orders, cart, pages and
  preferences.

This is a UI prototype: no backend, no real authorization, no payment, no fulfilment. Use
sample information only.
