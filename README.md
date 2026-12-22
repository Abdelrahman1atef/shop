# Kelancare

A dental supply marketplace demo as three independent React applications, built from one npm
workspaces monorepo: a customer storefront, a super-admin dashboard and a supplier portal.
The apps read from a Fastify API over MySQL; `npm run db:seed` fills it with the demo marketplace.

## Running the API and its database

The storefront, the admin app and the supplier portal all talk to a Fastify API in
`apps/api`, which owns a MySQL database through Prisma. From a fresh clone:

```bash
npm install                     # generates the Prisma client as a postinstall
docker compose up -d db         # MySQL 8: database shop, user shop, password shop, port 3306
cp apps/api/.env.example apps/api/.env
npm run db:setup                # generate, then migrate, then seed
npm run api:dev                 # the API on http://127.0.0.1:4000
npm run dev                     # the three apps on http://127.0.0.1:5170
```

`db:setup` is the one command to remember. `npm run db:migrate` and `npm run db:seed` still
work on their own, and both regenerate the Prisma client first, so neither can fail with
"@prisma/client did not initialize yet" after a schema change or a fresh pull.

Seeded accounts: `clinic@example.com` / `Customer#2026`, `supplier@kelancare.example` /
`Supplier#2026`, `admin@kelancare.example` / `Admin#2026`.

## Applications

| App | Folder | What it does |
| --- | --- | --- |
| Customer | `apps/customer-web` | Browse collections, search, product options and packs, cart, checkout with delivery zones and per-supplier delivery fees, orders, store pages, wishlist |
| Super admin | `apps/admin-web` | Store overview, products and pricing, packages, categories, review queue, order board, delivery zones, accounting, banners, store pages, settings, the migration review queue |
| Supplier | `apps/supplier-web` | Supplier overview, own products and packages, category feedback, review feedback, own accounting, store page proposals |

Each app is its own Vite project with its own `package.json`, `index.html`, router, entry
point and build output. Nothing from one app can reach another: a customer bundle never
contains admin or supplier screens.

The marketplace model behind this table (the supplier registry, offers, bundles, per-supplier
shipments, item-level returns, the migration review queue, IndexedDB storage) is in the tree, but
it is ahead of the screens: offers, bundles and item-level returns exist in
`packages/shared/src/domain/`, in the commands and in the tests, and not every one of them has a
screen. [docs/design/data-model.md](docs/design/data-model.md) has the table that says which is
which.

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

## Ports and the one-origin proxy

| Port | What listens there |
| --- | --- |
| 5170 | The origin the browser uses: the proxy in `scripts/app_servers.mjs`, started by `scripts/serve-all.mjs` |
| 5173 | The storefront's own Vite dev server |
| 5174 | The super admin's own Vite dev server |
| 5175 | The supplier portal's own Vite dev server |

One origin, three paths: `/` is the storefront, `/admin/` the super admin, `/supplier/` the
supplier portal. Each app sets its own `base` in `vite.config.ts`, so its built asset URLs already
carry the prefix. `npm run dev` starts the three Vite servers on 5173–5175 with `--strictPort` and
then starts a small proxy on 5170 (`scripts/app_servers.mjs`) that forwards `/admin/...` and
`/supplier/...` to the matching server and everything else to the storefront. The browser only
ever talks to 5170, which is why the app switcher in the header works in development and in a
built deployment. `npm run preview` does the same for the three `dist/` folders.

`npm run app-paths` checks the routing: it loads each of the three paths, follows the first module
the page loads, and fails unless that asset belongs to the app serving it. A failure there almost
always means a `base` was changed, not that the proxy is wrong.

A single app can still run on its own, at its own path prefix:

```bash
npm run dev --workspace @shop/customer-web -- --port 5173 --strictPort   # http://localhost:5173/
npm run dev --workspace @shop/admin-web -- --port 5174 --strictPort      # http://localhost:5174/admin/
npm run dev --workspace @shop/supplier-web -- --port 5175 --strictPort  # http://localhost:5175/supplier/
```

## Running it on Windows

Double-click `START_DEV.bat` in the repository root. In order, it:

1. checks whether something is already answering on port 5170, and opens the three apps if it is
   the dev server;
2. checks that `node` and `npm` are on the path;
3. runs `npm install` when `node_modules` is missing, or older than `package-lock.json`;
4. starts `npm run dev` in its own window;
5. waits up to 30 seconds for port 5170, then opens `/`, `/admin/` and `/supplier/` in the default
   browser.

### Why `npm ci` matters when `node_modules` predates the monorepo

"`node_modules` exists" is not the same as "the dependencies are installed". A tree installed
before the npm-workspaces restructure has no `@shop/core`, no `@shop/shared`, and no
`react-router`, `zustand` or `@tanstack/react-query` hoisted into it. The dev servers start
happily, then every import fails to resolve, and the page is blank with
`Failed to run dependency scan` or `Failed to resolve import "@shop/core/..."` in the browser
console.

The launcher compares the timestamps of `package-lock.json` and the marker npm writes on every
install, `node_modules/.package-lock.json`, and installs when the lockfile is newer or the marker
is missing. That covers a stale tree; it does not cover a tree that was installed some other way.
When in doubt:

```bash
npm ci      # deletes node_modules and installs exactly what the lockfile says
```

`npm ci` is the reliable one because it starts from an empty tree. `npm install` also works, but
it can keep a stale package around.

### What the launcher's messages mean

| Message | What it means | What to do |
| --- | --- | --- |
| `Node.js was not found.` / `npm was not found.` | Node, or Node without npm, is not on the path. | Install Node.js (which includes npm) and run it again. |
| `The dev server is already responding on port 5170. Opening the apps...` | A server is already up and its page is the storefront. | Nothing; the apps open. |
| `Port 5170 is in use, but it is not the expected app server.` | Something else holds 5170: another dev server, a container, a VPN client. | Close that service and run the script again. The script will not kill it for you. |
| `Installing npm dependencies...` then `npm install failed.` | The install itself failed, usually a registry or disk problem. | Read the output above the message, fix it, run the script again. |
| `The dev server did not respond on port 5170 within 30 seconds.` | The server started but never became ready. The server window stays open with the reason. | Read that window. The most common cause is the stale `node_modules` above. |
| `Dev server startup failed: ...` (in the server window) | The proxy gave up on one of the three apps. The detail names the app, the port and what it answered. | The detail usually says it all; see the next rows. |
| `... answered HTTP 200 (text/html) instead of JavaScript. If node_modules predates the monorepo, run "npm ci" in the repository root.` | Vite served the HTML shell for a module: the import graph is broken. | `npm ci` in the repository root. |
| `... is not answering yet: ECONNREFUSED` | That app's Vite server has not started yet, or it crashed. | Check the server window for that app's error. |
| `Timed out waiting for Vite dev apps: ...` | One app never became ready within 20 seconds. The detail carries the last probe result per app. | Look at that app's output; a port already in use is the usual cause. |
| `no app listening for /admin/ (admin-web) on port 5174` | The proxy is up but that app is not. | Start the dev servers again; do not open 5174 directly. |

The launcher does not trust Vite's banner to decide readiness. Vite colourises and rewords that
banner between versions, so the gate probes instead: it fetches each app's shell, finds the module
entry the shell points at, and fetches that module and two levels of its imports. A stale install
only shows up at the first module that imports something unresolvable, which is why the probe goes
below the entry.

## Demo behaviour

- All three apps share one local sample store, kept in IndexedDB (`kelancare` → `snapshots`) with
  `localStorage` as the fallback, so a supplier submission appears in the admin review queue and
  then on the storefront. An older `localStorage` snapshot (`dentora.demo.v1`) is read once and
  carried across.
- A stored snapshot that cannot be read is copied aside and reported in Admin → Settings rather
  than silently replaced by the samples; reading the copy back is a manual step.
- Four suppliers are built in and the registry accepts more, so a seed can add suppliers without a
  code change. One product carries one offer per supplier, keyed `productId@supplier`, and a cart
  line, a shipment item and an accounting line all name the offer rather than the product.
- A pack is the same product in a larger quantity. A bundle is several products sold as one unit
  by one supplier, priced once and limited by its components' stock. Packs are on screen; bundles
  are in the model, the cart and the checkout, and have no editor or storefront screen yet.
- Checkout writes one shipment per supplier, each with its own delivery fee (the supplier's own fee
  when it sets one, otherwise the zone fee), and the order's stage is its least advanced shipment.
  Returns are item level against a shipment line, inside that supplier's own window; the commands
  and their tests exist, the screens for them do not.
- Arabic and English, RTL and LTR, light and dark mode, three accent colours.
- Money is integer piastres in storage and EGP in the UI. Delivery zones, fees and saved
  addresses live in the same sample store.
- Admin → Settings → **Reset demo data** restores the generated marketplace: the catalogue,
  orders, cart, pages and preferences come back as seeded, through the same migration a loaded
  store goes through.

## Demo data

The store the three apps share is generated, not hand-written: a hundred suppliers, every
category populated, five thousand distinct master products with supplier offers under them, a
year of orders split into per-supplier shipments, and a cart that spans suppliers. The generator
lives in `packages/shared/src/data/demo/` and is wired in through the shop store, so the first
time an app opens an empty store it installs the generated marketplace where the demo data is
read from.

```bash
node scripts/seed-demo.mjs                       # counts, timings and snapshot size
node scripts/seed-demo.mjs --products 2000       # a smaller store
node scripts/seed-demo.mjs --suppliers 20        # a shorter supplier roster
node scripts/seed-demo.mjs --seed 7              # a different but still repeatable store
node scripts/seed-demo.mjs --out /tmp/shop.json  # the full snapshot, for inspection
```

Same seed, same marketplace: nothing in the generator reads the clock, `Math.random` or the
environment, so screenshots and tests stay stable. A product is a line from the catalogue
vocabulary (`blueprint.ts`) composed with its brand, shelf qualifier, variant and pack, which is
how a real dental catalogue is built: five thousand listings, no two with the same name, and no
listing a renamed copy of another. The four built-in suppliers keep their model identities; the
other ninety-six are invented Egyptian distributors named from the seed and handed to the model
through `supplierRegistry`, so the registry stays the only source of who may sell.

The dataset is generated in the browser rather than committed, so it costs about 22 KB of
JavaScript per app instead of several megabytes of JSON. The full snapshot is about 4 MB: it is
written to IndexedDB, which is why the demo store moved there. Browsers without IndexedDB fall
back to localStorage, where the demo store keeps two copies of the snapshot, so the installer
steps down a size ladder until both fit. Once installed, the installer's marker short-circuits
every later boot, so the app never builds the dataset just to throw it away; in a browser that
blocks localStorage, where the marker cannot persist, it checks the stored snapshot instead and
still does not regenerate. The store itself still reads and validates the snapshot on every boot,
which is where the load time goes. Admin → Settings → **Reset demo data** restores the generated
marketplace, not the small hand-written sample.

This is a UI prototype: no backend, no real authorization, no payment, no fulfilment. Use
sample information only.

## Documentation

Start at [docs/README.md](docs/README.md). The four documents that explain why the code looks the
way it does are the [decisions log](docs/design/decisions.md), the
[data model](docs/design/data-model.md), the [UI states and spacing](docs/design/ui-states.md) and
the [route map](docs/design/routes.md); [docs/development/TEST_EVIDENCE.md](docs/development/TEST_EVIDENCE.md)
records what each change was verified with. [docs/design/README.md](docs/design/README.md) indexes
the design documents, and that index is the only place the list is kept.
