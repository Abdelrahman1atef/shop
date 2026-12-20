# The marketplace data model

The store is one JSON snapshot in the browser. `shopSchema` in
`packages/shared/src/domain/shop.ts` is its contract, and every screen, store and test reads that
one shape. This document describes the snapshot as it stands, so that a new feature can be added
without reverse-engineering `packages/shared/src/domain/` first. The product decisions behind it
are in [decisions.md](decisions.md).

**Basis.** Written against main at `45cd887`, which carries all of it. Every path below is in this
tree; the table further down says which parts of the model have a screen.

Money is an integer number of piastres everywhere in the snapshot and is formatted for display
only at the edge (`packages/core/src/utils/money.ts`).

## The snapshot

| Part | Type | What it holds |
| --- | --- | --- |
| `suppliers` | `Supplier[]` | The registry. See below. |
| `products` | `Product[]` | The catalogue: one master product, with one or more supplier offers. |
| `bundles` | `Bundle[]` | Sellable sets of several products, owned by one supplier. |
| `orders` | `Order[]` | Placed orders, each with independent per-supplier shipments. |
| `cart` | `CartLine[]` (stored) | What the customer has picked, as ids and quantities only. |
| `saved` | `string[]` | Product ids in the wishlist. |
| `zones` | `Zone[]` | Delivery zones and their fees, parent and child. |
| `delivery`, `addresses` | `Delivery` | The chosen delivery address and the saved ones. |
| `categories`, `pages`, `banners`, `proposals` | | Storefront content and the review queue for it. |
| `settings` | `{ submissions, review, multiSupplierCart }` | Admin switches. |
| `accent` | `Accent` | The chosen accent colour. |

Two rules keep the snapshot honest. The `shopSchema` `refine` at the end of the file refuses a
snapshot whose cart lines do not name a product or bundle, whose products name an unknown
category, whose offers or shipments name an unregistered supplier, or whose bundles are invalid.
The supplier check only runs when the snapshot carries a `suppliers` array at all: with no
registry, it returns true, so a snapshot saved before the registry existed still loads.
And nothing writes to the snapshot except `apply()` in `packages/shared/src/data/shop_commands.ts`:
a screen sends an action, `apply` returns the next snapshot, and `store.send` stores it.

Every mutable record carries a `version` (products, offers, bundles, categories, banners). A
screen that edits one passes the record it read, and the command looks that record up by id and
refuses when its `version` no longer matches, with "This item changed. Please reopen it."
(`find()` in `shop_commands.ts`). On top of that, `store.send` is handed the snapshot the screen
rendered from and refuses the write if storage has replaced it, which is how a change made in
another tab is caught. That is the whole concurrency story: there is no server, so those two
checks are the only guard.

## What has a screen and what does not

The model is ahead of the screens. This table is the honest split, so nobody goes looking for a
view that is not there.

| Part of the model | Data and rules | Screen |
| --- | --- | --- |
| Suppliers, registry | Yes | Read wherever a supplier is named |
| Offers (`productId@supplier`) | Yes, and the cart, the checkout and accounting all use them | No side-by-side offer comparison on the product page yet |
| Packs | Yes | Yes, on the product card and the product page |
| Bundles | Yes, including cart lines and checkout | No editor and no storefront screen yet |
| Per-supplier shipments and fees | Yes, written at checkout | The checkout shows the summed fee; the order views show the order's aggregate stage, not each shipment |
| Item-level returns | Yes, with the commands and their tests | No screen sends `return` or `returnStatus` yet |
| Migration and its conflict queue | Yes | Admin → Settings shows a "Migration review" panel listing every conflict, and a "Damaged saved data" panel when a stored snapshot could not be read |
| Paging | Yes | The products screen, through `Pager` |

## Suppliers and the registry

`supplierSchema` in `packages/shared/src/domain/suppliers.ts`:

| Field | Meaning |
| --- | --- |
| `id` | Any trimmed string of 1 to 64 characters; the four built-in ids are lower-case slugs. Never changes for a built-in supplier. |
| `name`, `ar` | Display names. |
| `initials` | Two letters for the supplier badge. |
| `fee` | This supplier's own delivery fee in piastres. Unset means the zone fee applies. |
| `prepDays` | Days the supplier needs before dispatch. |
| `rating`, `area`, `policy` | Storefront facts. |
| `returnWindowDays`, `returnPolicy` | How long after delivery this supplier takes returns, and the policy shown with it. Defaults 14 days. |

Four suppliers are built in (`builtInSupplierIds`), and they are the only identities the model
fixes:

- `kelancare-supply` (Kelancare Supply, the owner's own store)
- `nile-supply` (Nile Supply)
- `cairo-dental` (Cairo Dental)
- `delta-dental` (Delta Dental)

A supplier id is any id that exists in the registry: `SupplierId` is `string`, not a union of the
four. `defaultSuppliers()` builds the four. `supplierRegistry(extra)` puts the built-in four first
and appends any further supplier a seed passes in, skipping an id that is already there, so a seed
can add suppliers but cannot redefine one of the four. The snapshot's registry check
(`shopSchema` refine) requires every offer's `supplier`, every shipment's `supplier` and every
shipment item's `supplier` to be registered. A snapshot that names an unknown supplier fails
validation instead of reaching a screen.

`activeSupplierId` is the identity the supplier workspace acts as. It is a single constant,
because a staff user has one role (see [decisions.md](decisions.md), decision 1); a later phase
replaces it with the signed-in supplier. It is used by the supplier-scoped commands to refuse work
on another supplier's shipment.

## Products and offers

A `Product` is the master record: what the thing is. An `Offer` is one supplier's commercial
listing of it: what that supplier charges and how many it has.

Product fields worth knowing:

- `name`, `ar`, `brand`, `category`, `image`, `specs`: catalogue facts.
- `optionGroups`: the choices a customer makes (`Shade`, `Glove size` and so on). An offer may
  narrow them to the configuration it actually sells.
- `pack`: `{ size, price, original? }`, the same product in a larger quantity. See below.
- `offers`: `Offer[]`. This is where the commercial numbers live.
- `price`, `original`, `stock`, `status`, `owner`, `sales`, `version`: the legacy single-owner
  fields. They stay because older saved carts and orders were written against them, and because
  `owner` still says whether the listing is the admin's own or a supplier's. Treat them as a
  fallback, not the source of truth: the offer's numbers win wherever an offer exists.

Offer fields: `id`, `productId`, `supplier`, `price`, `original?`, `stock`, `sku`,
`options?` (the exact configuration, when narrower than the product), `packSize?`, `status`,
`version`.

An offer's id is `productId@supplier`, built by `offerId(productId, supplier)` in
`packages/shared/src/domain/offers.ts`. That key is the model's central idea: one product sold by
three suppliers is one product with three offers, `D101@kelancare-supply`,
`D101@nile-supply`, `D101@cairo-dental`, and a cart line or a shipment item names the offer it
belongs to, never just the product.

`offersOf(product)` reads the list, and `offerById(products, id)` finds an offer across the
catalogue. `bestOffer(offers)` is the cheapest published offer in stock: that is the rule a
product page should lead with once it compares suppliers, and nothing calls it yet.

## Packs

A pack is the same product in a larger quantity, sold at its own price:

```ts
pack: { size: 4, price: 4200, original: 5000 }   // four units for 42 EGP
```

A pack has no stock of its own. It is the product's stock, counted `size` units at a time: a cart
line with `packSize: 4` and quantity 2 consumes 8 units, its limit is
`floor((stock - units already in the cart) / 4) + quantity`, and its price is the pack's price.
A cart line is only valid while `product.pack.size` still equals the `packSize` it was added with,
so removing or resizing a pack invalidates the lines that named it instead of silently repricing
them. An offer can carry a `packSize` too, when a supplier sells the pack rather than the single.

## Bundles

A bundle is its own sellable unit: several different products sold together, priced once, owned
by one supplier. `bundleSchema` in `packages/shared/src/domain/bundles.ts`:

```ts
{ id, version, name, ar?, supplier, price, original?, image, status,
  components: [{ offerId, quantity }] }   // 1 to 20 components
```

- A component names an **offer**, not a product, so the bundle is tied to one supplier's listings.
- A component can never be a bundle: a bundle does not contain a bundle.
- `bundleStock(bundle, index)` is the smallest `floor(offer.stock / component.quantity)` across
  the components, and a component that is not `Published` counts as zero, so a rejected offer
  inside a bundle takes the bundle off sale. That is why `BundleIndex` carries each offer's status
  and not only its stock. `bundleAvailable` is `status === "Published"` and that number above
  zero.
- `bundleProblems(bundle, index)` lists why a bundle is invalid, and the snapshot's `refine`
  refuses a snapshot where it returns anything: a component that is not an offer, a component from
  another supplier, a component quantity below 1.
- `bundleIndex(shop)` in `packages/shared/src/domain/cart.ts` builds the `{ bundles, offers }`
  index those functions read.

In the cart a bundle line sets `bundleId` and is priced as the bundle, limited by
`bundleStock` minus what is already in the cart. At checkout the components are what leave the
shelf: each component's offer stock is decremented by `component.quantity × line quantity`, and
the shipment item records `bundleId` and the components so fulfilment knows what to pick.

## The cart

The stored line is deliberately small, so a catalogue change cannot leave stale copies behind:

```ts
{ id, offerId?, bundleId?, options?, packSize?, quantity }
```

`resolveCartLines(shop)` in `packages/shared/src/domain/cart.ts` turns each stored line into a
`CartLine` against the live catalogue: name, image, price, the resolved options, a stable `key`
for matching lines, `limit`, `valid` and `available`. A line whose product no longer exists
resolves to an unavailable line rather than crashing the cart screen.

Three helpers decide what is billable: `billableLines` keeps the lines that are available, valid
and inside their limit; `cartAmount` totals them; `cartInvalid` says whether any line is not.
`cartSignature(shop, lines)` is the fingerprint the checkout screen watches, so a cart that
changes in another tab while the checkout is open is noticed.

## Checkout, shipments and fees

The `checkout` command in `packages/shared/src/data/shop_commands.ts` is where a cart becomes an
order, and it is the only place that does so. In order:

1. Validate the delivery address (`deliverySchema`) and look up the zone fee with `quote`. No
   zone, no order.
2. Check the cart is not empty.
3. Check every line: product available, pack size unchanged, enough stock for
   `quantity × packSize`, options still valid.
4. Take the stock off the offer (`offer.stock`, and `product.stock` mirrored from the owner's own
   offer), bump versions.
5. Group the lines by supplier and build **one shipment per supplier**.
6. Give each shipment its own delivery fee: `deliveryFee(supplier, zoneFee)` in
   `packages/shared/src/domain/shipments.ts` returns the supplier's own `fee` when it has one and
   the zone fee otherwise, never both, and records which rule produced it in `feeSource`.
7. Sum the shipment fees. The order's `deliveryFee` is that sum, never the zone fee on top of it.
8. Refuse the order if `settings.multiSupplierCart` is off and there is more than one shipment,
   and refuse it if `expectedFee` was passed and no longer matches, which is how a fee that
   changed under the customer is caught before the order is placed.
9. Write the order with both views: `shipments` (per supplier) and `items` (the flat order view
   older screens read).

A `Shipment` is `{ supplier, stage, deliveryFee, feeSource, shippedAt?, deliveredAt?,
receivedAt?, items, returns }`, where `feeSource` is `"supplier"` or `"zone"` for an order placed
here, and `"imported"` for a fee that arrived with a migrated order and is neither of today's
rules. The items are **frozen copies**: name, price, options, pack size
and SKU are copied at checkout, so editing the catalogue tomorrow does not rewrite yesterday's
invoice.

`aggregateStage(shipments)` gives the order's stage: the least advanced of its shipments. An order
is only as far along as its slowest part. The `advance` command (admin only) moves the order and
every shipment together, which is the current behaviour until a supplier advances its own
shipment. `shipmentsBySupplier` groups shipments by supplier for a screen that needs that; nothing
calls it yet.

The delivery total is worked out twice, by the same rule: `cartDeliveryFee(lines, products,
suppliers, zoneFee, bundles)` in `packages/shared/src/domain/shipments.ts` is what the checkout
screen shows before the customer pays, and the `checkout` command recomputes it with `deliveryFee`
when it writes the order. The bundle list is a required argument rather than an optional one, so a
caller that forgets it fails to compile instead of quoting a fee of zero for a bundle cart. `expectedFee` is what keeps the two in step: if the total the customer
saw is no longer the total the order would carry, the order is refused instead of charged.

## Returns

`returnSchema` on a shipment: `{ sku, quantity, reason, status, at }`, where status is one of
`Requested`, `Accepted`, `Rejected`, `Received`.

A return is requested against one item of one shipment. The `return` command checks that the
shipment holds that offer, that the acting supplier owns the shipment (admin may act on any), that
the shipment is `Delivered`, that the return is not dated before delivery, that it is inside the
supplier's `returnWindowDays`, that the quantity is a whole number above zero and no more than the
line has left after earlier non-rejected returns, and that a reason was given. `returnStatus`
moves it Requested → Accepted or Rejected, and Accepted → Received, and refuses any other
transition.

## Accounting

Two reports, both reading orders rather than today's catalogue:

- `salesReport(shop, role, filters)` is the admin view across everything, with date and stage
  filters.
- `supplierReport(shop, supplier, filters)` is one supplier's view. It reads the frozen shipment
  items for that supplier, and falls back to the legacy item owner for orders that predate
  shipments. It counts that supplier's gross, its delivery fees and its non-rejected returns, and
  the copy of the order it returns carries only that supplier's own shipment: no other supplier's
  lines, prices or statuses.

Both live in `packages/shared/src/domain/sales.ts`.

## The migration and its conflict queue

`migrate(shop, preview?, now?)` in `packages/shared/src/data/migration/migrate.ts` folds the older
single-owner store and the removed marketplace preview's snapshot into one marketplace snapshot.
It runs on every load, so it has to be safe to run twice:

- It is pure. It never writes to its input; it returns a new snapshot. The only thing it reads
  from outside is the clock, passed in as `now` so a test can fix it.
- It is repeatable. Every record it creates has a deterministic id, and an existing record is
  never replaced, so running it on its own output with the same clock changes nothing.
- The caller keeps the snapshot as it was before the migration, which is what makes it
  reversible.

What it does:

1. Products without offers get a **primary offer** built from their legacy fields, owned by the
   supplier `supplierForOwner` names (`admin` → `kelancare-supply`, `supplier` → `nile-supply`).
2. Orders without shipments get shipments grouped by the supplier that owns each line, each with
   its own fee from `deliveryFee`, and the order stage becomes the aggregate.
3. Preview offers are matched through the explicit tables in
   `packages/shared/src/data/migration/mappings.ts`, keyed by the preview's own
   `product-seller-value-format-pack` offer key, so the configuration travels with the offer.
4. Preview orders are imported once, keyed by their own id, with their shipments and fees. Their
   fee is labelled `"imported"`, because it was charged under the old rules and is neither the
   supplier's fee nor the zone's today. A cancelled preview order is not imported, because it
   would read as an active order.
5. A delivered shipment on an imported order is dated at the moment of import, so its return
   window opens then. A fixed calendar date would already be in the past, and nothing on an
   imported delivered order could ever be returned.

Anything the tables cannot place becomes a **conflict** instead of a guess. A conflict is
`{ kind, source, target, existing, imported, note }`, with kind one of:

| Kind | Raised when |
| --- | --- |
| `duplicate-mapping` | Two preview listings map to one master product. |
| `price` | The preview's price differs from the price already recorded for that supplier. |
| `stock` | The preview's stock differs from the stock already recorded. |
| `configuration` | This supplier already sells this configuration under another SKU. |
| `unknown-product` | No explicit product or supplier mapping exists for a record. |

The migration returns a `MigrationReport` (`version: 1`, counts of products, offers, shipments and
imported orders, and the conflicts), and the store exposes the last one as `store.migration()`.
Nothing is overwritten and nothing is silently dropped: a record either arrives with an explicit
mapping or waits in the queue for a reviewer.

## Storage

`packages/shared/src/data/snapshot_db.ts` and `packages/shared/src/data/shop_storage.ts`.

The snapshot goes in IndexedDB, because a generated marketplace of thousands of products is a few
megabytes and `localStorage` cannot keep two copies of it. The database is `kelancare`, the object
store is `snapshots`, and three keys matter:

| Key | What it is |
| --- | --- |
| `shop` | The current snapshot. |
| `shop.previous` | The snapshot as it was before the last write or migration. |
| `shop.broken` | A payload that could not be parsed, kept so it can be recovered. |

`localStorage` is the fallback, used when `indexedDB` is not there at all. It holds the same
snapshot under `dentora.demo.v1`, the previous one under `dentora.demo.v1.previous`, and a
damaged one under `dentora.demo.v1.broken`. On the first load of the new store, an existing
`localStorage` snapshot is read once and carried into IndexedDB, so an older browser keeps its
data.

The store module is the only thing that reads or writes either of them:

- `read()` answers synchronously from `localStorage` (the fallback path).
- `hydrate()` answers asynchronously from IndexedDB and emits when it lands.
- `store.ready()` is false until the stored snapshot is in memory. The session reports `loading`
  until then, which is what `ShopGate` renders, so a seeded store never flashes the samples before
  the real snapshot arrives. A browser with no stored snapshot is ready immediately.
- `store.send(action, expected)` applies an action and writes the result, keeping the snapshot it
  replaced under `shop.previous`. A send while the store is not ready is refused with "The shop is
  still loading. Try again in a moment.". A `QuotaExceededError` becomes the message "Storage is full. No
  changes were saved."; any other failure leaves the change in memory and warns "Local storage
  unavailable. Changes are temporary.".
- A payload that cannot be parsed is copied to `shop.broken` and reported as damaged, so the
  samples are shown without destroying what was there. The copy is awaited and `store.damaged()`
  says `"kept"` or `"lost"`, so a browser that refuses the copy is reported rather than failing
  unseen. Admin → Settings shows it next to the migration queue and says that reading the copy
  back is a manual step nothing in the app performs.
- `reset` does not restore the raw samples: it restores `migrate(seed())`, the post-migration
  baseline, so a reset store is in the same shape as a loaded one.
- A `storage` event from another tab re-reads and re-emits, so two tabs of the same app stay in
  step.

## Paging

Lists that can hold thousands of rows page in the data source, not in the view.

- `ProductsLocalDataSource.list({ limit, offset, ... })` filters the whole catalogue, then returns
  `{ products: visible.slice(offset, offset + limit), total: visible.length }`. The total is the
  whole filtered set, so a pager can show honest page counts and only the requested page is ever
  built.
- `useProductsScreen` turns the page number into an offset: `page × pageSize`, default 24. Lists
  that are fixed-length by design (the overview, the review queue) pass their own `limit` and
  always start at row zero.
- The store resets `page` to 0 whenever the owner, status or query changes, so a filter never
  lands on an empty page.
- `Pager` in `packages/shared/src/presentation/widgets/Pager.tsx` renders "Showing 25–48 of 120 ·
  Page 2/5" and hides itself when there is one page.

## Adding a feature without guessing

1. Put the record in the snapshot and give it a zod schema in `packages/shared/src/domain/`. If it
   can be edited, give it a `version`.
2. Add the invariant to the `shopSchema` refine, not to a screen: an unknown supplier, category or
   component should fail validation once, in one place.
3. Add the write as an action on the `Action` union and a `case` in `apply()`. Check the role, the
   version and the invariant there; a screen is not a place to enforce a rule.
4. Extend `migrate()` so an older snapshot gets the new record's default, and add a test to
   `tests/migration.test.ts` that migrates a snapshot without it.
5. Read it through a repository, not from `shop` directly, if the screen needs filtering or
   paging.
6. Render it through `ScreenState` so its loading, error and empty cases are the shared ones; see
   [ui-states.md](ui-states.md).
