# Decisions log

Decisions behind the Kelancare marketplace, each with the reason it was made and what it ruled
out. Every entry names the code that carries it, so a reader can check the decision against the
implementation. This file records decisions, not the shape of the code:
[data-model.md](data-model.md) describes the model as it stands.

Each entry says who made it. An **owner decision** is one the owner gave, in conversation or in
the product spec this project was built from. A **design decision** is one taken in the design of
the code and written down here because it is load-bearing and not obvious. When a decision is
reopened, add a new dated entry that says which earlier one it replaces instead of editing the old
one: the record of what was decided, and when, is what stops the next person re-litigating it. The
numbers are stable, so other documents can refer to an entry by number.

**Basis.** These entries describe main at `45cd887`, where the marketplace model landed: the
supplier registry, offers, bundles, per-supplier shipments, item-level returns, the migration and
its conflict queue, the IndexedDB store with its localStorage fallback, and paging. Every path
named below is in this tree. Where a decision has no screen behind it yet, the entry says so.

## 20 December 2026

### 1. Authentication stays deliberately simple: one role, no accounts

**Decision.** A staff user has exactly one role, `admin` or `supplier`. There are no customer
accounts, no permission matrix, and no approval flow for accounts.

**Why.** The whole application runs in the browser on synthetic data, so there is no server that
could enforce a permission. A matrix of checkboxes would be screen furniture that lies about what
is protected, and it would have to be maintained against a backend that does not exist. The two
staff workspaces need exactly one thing from identity: which role they are, so that each scopes
its data and refuses the other's work. A role is enough for that, and a role is all that is left.

**What it ruled out.** Sign-in, sign-up, password reset and session handling. A permission
matrix, per-action grants and role codes. Account approval or invitation flows. Customer accounts
of any kind: the storefront has no notion of a signed-in person. The simulated user and the
simulated permission directory that used to sit in the tree, which were removed on purpose rather
than left as dead scaffolding.

**In the code.** `Role` in `packages/shared/src/domain/shop.ts`. Every staff command takes a
`role` and refuses the wrong one: `setting`, `review`, `visibility`, `decideChange`, `zone`,
`banner` and `advance` in `packages/shared/src/data/shop_commands.ts` each check it, with messages
such as "Only an admin can change store settings." The customer's own commands (a favourite, a cart
quantity, a delivery address) carry no role, because the storefront has no identity to carry. The
supplier workspace acts as one identity, `activeSupplierId` in
`packages/shared/src/domain/suppliers.ts`, with a comment saying a later phase replaces it with the
signed-in supplier, and the supplier-scoped commands use it to refuse another supplier's shipment. Nothing reads a user, a session or a
permission anywhere in `apps/` or `packages/`.

### 2. A cart may or may not hold items from more than one supplier, and that is a setting

**Status: open.** This entry records how the code holds a question the owner has not answered, not
an answer. What settles it is the commercial model itself: whether a customer expects an order to
arrive as one delivery or as several, and whether the business is four shops behind one storefront
or a marketplace. When that is decided, the setting stops being a setting: one behaviour stays and
the other is deleted.

**Decision.** Until then, whether one cart can carry items from several suppliers is an admin
setting, `settings.multiSupplierCart`, and it defaults to on.

**Why.** A single-supplier cart means a marketplace that behaves like four shops sharing a
storefront; a multi-supplier cart means one order that arrives in parts. Both are defensible, so
both behaviours exist behind one switch instead of the code committing to either. Turning it off
must not require rewriting the cart, the checkout or the order: it changes one check.

**What it ruled out.** Hard-coding either behaviour. A per-supplier checkout that splits the cart
into separate orders. A separate cart per supplier. Reading the setting anywhere except at the
moment a line is added and at the moment the order is placed, which is where it is read today.

**In the code.** `settings.multiSupplierCart` in the `shopSchema` in
`packages/shared/src/domain/shop.ts`, default `true`. Enforced by the `quantity` command when a
line is added and by the `checkout` command when the order is placed, both in
`packages/shared/src/data/shop_commands.ts`, with the message "Your cart can only hold items from
one supplier." Exposed in Admin → Settings, which renders the keys of `shop.settings` in
`apps/admin-web/src/features/settings/presentation/views/SettingsView.tsx`.

### 3. A pack and a bundle are different things, and both exist

**Decision.** A pack is the same product in a larger quantity. A bundle is several different
products sold together as one purchasable unit. They are separate concepts with separate records.

**Why.** The two words were being used for each other, and the difference decides almost
everything downstream: what a customer sees on a product page, how stock is counted, what
fulfilment picks, and what a return is against. A pack is a quantity of one offer, so it shares
that offer's stock and can only be sold while enough units remain for the pack. A bundle is its
own sellable thing with its own price, so it has no stock of its own: what it can sell is whatever
its components can supply, which is the smallest of the components' stock divided by the quantity
the bundle takes.

**What it ruled out.** Modelling a bundle as a product with a `packSize`, which would have made
"a set of different products" indistinguishable from "more of one product". Letting a bundle name
another bundle as a component. Letting a bundle mix suppliers: a bundle belongs to one supplier,
and every component has to be an offer of that supplier. Selling a bundle whose components are not
all published and in stock: an unpublished component counts as zero, so a rejected offer inside a
bundle takes the bundle off sale.

**In the code.** Packs are `packSchema` on the product, `{ size, price, original? }`, in
`packages/shared/src/domain/shop.ts`, and they have screens. Bundles are `bundleSchema` in
`packages/shared/src/domain/bundles.ts`, with `bundleStock`, `bundleAvailable` and
`bundleProblems`. A bundle line in the cart is priced as the bundle and limited by
`bundleStock`, in `resolveCartLines` in `packages/shared/src/domain/cart.ts`. At checkout the
components are what leave the shelf, in the `checkout` command. No screen creates or shows a
bundle yet: the model, the cart, the checkout and their tests exist, the editor and the storefront
surface do not.

### 4. Returns are item level, against a shipment line, inside that supplier's window

**Decision.** A return is requested for one item on one shipment, and the window and the policy
belong to the supplier who shipped it.

**Why.** One order can hold several suppliers' shipments, and each supplier sets its own return
window and policy (`returnWindowDays`, `returnPolicy`). An order-level return would have to invent
a single window across suppliers that do not share one, and it would let a customer return one
supplier's goods against another supplier's shipment. An item-level return against a shipment
line has exactly one owner, so the supplier who has to decide it is never in doubt.

**What it ruled out.** Order-level returns. A global return window. Returns before the shipment
was delivered, and returns dated before delivery. Returning more units than the line holds, or
than are left after earlier non-rejected returns. A supplier deciding another supplier's return.

**In the code.** `returnSchema` and the `returns` array on `shipmentSchema` in
`packages/shared/src/domain/shipments.ts`. The `return` and `returnStatus` commands in
`packages/shared/src/data/shop_commands.ts` enforce delivery, the supplier's window, the quantity
and the reason, and check that a supplier only touches its own shipment. The lifecycle is
Requested → Accepted or Rejected, and Accepted → Received. The windows are per supplier in
`defaultSuppliers()` in `packages/shared/src/domain/suppliers.ts`. No screen sends these commands
yet; the model, the commands and their tests exist, the customer and staff screens for returns do
not.

### 5. The simulated marketplace preview was removed; the three apps are the product

**Decision.** The marketplace preview is gone. The storefront, the super admin and the supplier
portal are the product, and there is no fourth surface to keep in step.

**Why.** The preview was an exploration that duplicated the three apps inside one route namespace,
with its own data, its own navigation and its own screens. Two renderings of the same idea drift,
and the drift is invisible until someone compares them. Keeping one of them is cheaper than
keeping both honest.

**What it ruled out.** The `#/market` namespace and everything under it, the preview strip, the
header and sidebar links to it, and the screens, styles and stores that only existed to render it.
A redirect for old bookmarks: a redirect would itself be a `#/market` route, so an old bookmark
lands on whatever the app shows for a path it does not know. The preview's data module stays,
because the migration's tests read `samplePreview()` and check the mapping tables against its
catalogue and offer keys; nothing renders it and no route reaches it.

**In the code.** `docs/design/marketplace-preview.md` records what was removed and why.
`packages/shared/src/features/market-preview/data/` is the data module that stays.

### 6. Suppliers are a registry, not a fixed four

**Decision.** Four suppliers are built in. A supplier id is any id that exists in the shop's
supplier registry, and the demo seed adds more.

**Why.** The four built-in suppliers are the cast of the demo, not the limit of the model. Typing
a supplier as a union of four ids would push a code change into every screen, command and test
each time a fifth supplier appears, and the demo seed does add more. A registry keeps the
identities that must stay stable (the four) separate from the identities a snapshot may carry
(any registered id), and the snapshot validates against the registry, so an offer or a shipment
naming an unknown supplier fails validation instead of reaching a screen.

**What it ruled out.** A union type of four ids on offers, shipments and commands. Per-supplier
branches in the code. A supplier list hard-coded in a screen. A seed that invents an id the model
does not register.

**In the code.** `builtInSupplierIds`, `defaultSuppliers()`, `supplierRegistry(extra)` and
`SupplierId = string` in `packages/shared/src/domain/suppliers.ts`, with the snapshot's registry
check in the `shopSchema` refine in `packages/shared/src/domain/shop.ts`. The demo seed adds its own
suppliers through `supplierRegistry(extra)`, where a built-in id always wins, so a seed can add a
supplier but can never redefine one of the four.

### 7. The admin owns no listings; Kelancare's own store is a supplier like any other

**Owner decision.** The product spec this project was built from states it.

**Decision.** The super admin oversees and governs. It owns no listings and sells nothing. The
store's own goods belong to Kelancare Supply, which is a supplier in the registry with an id, a
fee, a return window and a workspace, exactly like the other three.

**Why.** If the admin could own listings, the split the whole model is built on collapses. The
admin decides supplier submissions, so an admin-owned listing would have the admin reviewing
itself. Accounting compares sellers, so an admin-owned listing would need a second kind of seller
next to the suppliers. And an order would have to name a seller that is not a supplier, which
breaks the rule that every commercial record belongs to exactly one supplier.

**What it ruled out.** A second seller kind beside suppliers. An admin workspace with its own
products, orders or accounting. A "store" concept that sits outside the registry. Reviews in which
the decider is also the submitter.

**In the code.** `supplierForOwner` in `packages/shared/src/data/migration/mappings.ts` maps the
old `admin` owner to `kelancare-supply`, and `defaultSuppliers()` in
`packages/shared/src/domain/suppliers.ts` carries that supplier with a comment saying it is a
supplier like any other, never the admin. Supplier-scoped accounting reads a supplier's own
shipments by supplier id, and the admin's report reads the same orders across every supplier, so
there is one kind of seller and not two. The legacy `owner: "admin"` field is still on a product
and the `save`
command still writes `owner: action.role`, so an admin can create a listing today that the model
would attribute to Kelancare Supply. Closing that path is a code change and has not been made.

### 8. One master product, one offer per supplier, compared on the product page

**Owner decision.** The product spec this project was built from states it.

**Decision.** The catalogue holds one record per product. Each supplier's commercial listing of it
is a separate offer under that product, keyed `productId@supplier`, and the product page is where
the offers are compared.

**Why.** This is the model's central idea, and it is what makes four suppliers one catalogue
rather than four catalogues with the same products in them. Price, stock, SKU and the exact
configuration belong to the supplier, so they belong to the offer; name, brand, category and the
option groups belong to the product. Everything downstream then names an offer and never a bare
product: a cart line, a shipment item, an accounting line and a return. Without that, two
suppliers selling the same box would be two products, the catalogue would duplicate on every
supplier addition, and "the same product cheaper elsewhere" would have nowhere to live.

**What it ruled out.** One product record per supplier. A price or a stock count on the product as
the source of truth. A product with no offer. An order line that names only a product. A supplier
list on the product page that is not built from offers.

**In the code.** `offerId(productId, supplier)` and `offerSchema` in
`packages/shared/src/domain/offers.ts`, `offers` on the product in
`packages/shared/src/domain/shop.ts`, `offerId` on cart lines and on shipment items, and the
accounting reports reading shipment items. The comparison itself is not built yet: the product
page does not list a product's offers, and `bestOffer` has no caller.
[data-model.md](data-model.md) records that in its table of what has a screen.

## 21 December 2026

### 9. A customer can undo an order inside a published window, and every request opens a case

**Decision.** A customer may cancel their own order for 30 minutes after placing it, and only while
it is still `Processing`. After that the order cannot be cancelled; what is left is a return on a
delivered shipment, under the supplier's own window, or a complaint. Cancel, return request and
complaint each open a case with a reference and a date, and the order page lists them.

**Why.** The main project's specifications require all three (F04 FR-ORD-001 and TC-COD-CANCEL-30M,
F09 FR-RET-001/002, F12 FR-WEB-SS06), and the app had none of them: an order could be read and
nothing else. A person who has just placed an order by mistake has no other way out, and a person
with a problem has no way to say so and be given something to quote back.

The window is a rule, not a button, so it lives in `cancelWindowEnds` and `cancelRefusal` in
`domain/order_service.ts`, which both the `cancel` command and the order page read. A screen that
counted the minutes itself would eventually offer a button the command refuses.

**What it ruled out.** Cancelling after a shipment has moved: the goods are gone, and the return
path is the honest one. Cancelling an order twice. A silent cancel that leaves the stock where the
checkout took it: a cancelled order never shipped, so the units go back to the offer that sold
them, the product's sales count drops, and the order leaves the sales and supplier reports. A
return on a cancelled order. A complaint that changes the order: it opens a case and decides
nothing.

**In the code.** `cancel`, `returnRequest` and `complaint` in `packages/shared/src/data/shop_commands.ts`;
`cancelledAt` and `cases` on the order in `packages/shared/src/domain/shop.ts`; the helpers in
`packages/shared/src/domain/order_service.ts`. The customer's return request and the staff `return`
command share one function (`addReturn`), so the delivery, window, quantity and reason rules cannot
drift apart; only the supplier-ownership check is the staff side's. The screens are
`OrderShipmentsSection` (per-shipment window, policy, days left, return requests and the staff
decisions) and `OrderSupportSection` (cancel, complaint, the case list), both in
`packages/shared/src/features/orders/presentation/sections/`. Cancelled orders have their own tab
on the order board and in the customer history, and `salesReport`/`supplierReport` skip them.

**Limit.** The app is frontend-only, so a case is a record in this browser's demo store. The order
page says what happened ("the order never shipped, and the stock went back") rather than implying a
server acknowledged it.
