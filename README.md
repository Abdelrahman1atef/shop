# Kelancare

Three React frontends demonstrate a dental supply store with synthetic products, prices in EGP, orders and one supplier. The apps support English and Arabic. The customer starts with a sample account and two cart items.

## Marketplace design preview

Choose **Marketplace preview** in any application to enter the connected design prototype. The simulation strip switches between the [customer store](http://127.0.0.1:5173/#/market), [supplier portal](http://127.0.0.1:5173/supplier/#/market) and [Super Admin](http://127.0.0.1:5173/admin/#/market). **Exit preview** returns to the original demo. The preview keeps separate local sample data, including its own cart, and reuses the existing language, theme and accent. Use fictional information only.

See the [design walkthrough and scope](docs/design/marketplace-preview.md) for the ten approval screens, simulated scenarios and limits.

## Run locally

Use Node 24 and npm. Run `npm ci` on a fresh Windows x64 checkout and `npm run dev -- --host 127.0.0.1` to start Vite. Dependencies are already installed in the provided workspace. The offline lockfile includes Windows x64 native bindings. Use an online `npm install` to resolve matching platform bindings on another operating system.

| Application | Local path | Main tasks |
| --- | --- | --- |
| Customer | [Storefront](http://127.0.0.1:5173/) | Browse collections, search, sort, save items, add to cart, place a sample order and track progress |
| Super admin | [Admin](http://127.0.0.1:5173/admin/) | Manage listings, price and stock, review submissions, update orders and change supplier settings |
| Supplier | [Supplier](http://127.0.0.1:5173/supplier/) | Submit products, categories and content, track approval and review feedback |

Use the same origin and browser profile for all three apps. Links in the account menu, footer and management navigation switch apps. Local storage shares the demo between tabs. If storage is unavailable, changes last only in the current page. **Admin → Settings → Reset demo data** restores the sample catalog, orders, wishlist, cart, pages, accent and switches. Language and light or dark mode are separate browser preferences.

## Purchasing and delivery

- Open the [cart](http://127.0.0.1:5173/#/cart) from the storefront header. The quick cart after an addition also leads to the full page or directly to [checkout](http://127.0.0.1:5173/#/checkout). A changed cart or price requires review before submission.
- **Admin → Delivery zones** manages countries, cities and districts with bilingual names, EGP fees, availability and optional map centers. Mark frequently used districts as popular. The demo starts with Egypt, Cairo, Giza and Alexandria. The matching district overrides the city rate, which overrides the country rate. A zero rate gives free delivery. Pausing a named location blocks its recognized descendants. Unlisted city and district names use the parent rate. This demo uses typed or selected names for pricing and does not verify geographic boundaries.
- **Pick on map** loads visible [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) on demand. Drag, tap or use arrow keys, zoom, then accept the pin. The provider receives normal web requests for the visible map area. Device location is optional and requires permission. Manual entry works without a map. No geocoding or automatic street address lookup runs. Use sample data only.
- The order summary and receipt include delivery separately. Placing an order freezes the fee. Sales reports remain merchandise-only.
- **Save address** stores a reusable named location. **New address** adds another location. Select a card to update its details, change the default or remove a saved location. **Remember for next time** saves the active entry at checkout. Removing the saved address leaves past order snapshots intact. These records, including coordinates if selected, are accessible to anyone using this origin and browser profile. The supplier report omits delivery details. Resetting demo data clears the saved address and replaces order history.
- [My orders](http://127.0.0.1:5173/#/orders) supports order and product search and status filters. Every order links to a receipt and timeline such as [order 1048](http://127.0.0.1:5173/#/orders/1048). **Admin → Orders** advances processing to shipped and then delivered. The customer can acknowledge delivery once. Confirmation leaves delivered sales totals unchanged. Existing sample orders without a delivery address or timestamp keep those details blank. Times use UTC.

## Store customization

- **Admin → Products** starts on **My products**. Choose **Supplier products** or **All products** to change the scope. Each view has a count, search and status filter. The overview metrics continue to cover the whole catalog.
- **Categories** in both dashboards lets you add and edit English and Arabic names, upload or drop a local image or select a sample image, choose one of eight dental option templates and control visibility in category navigation. Admins can reorder categories. Hiding a category keeps published products in search and Shop all. Renaming preserves product links. Suppliers see their own product counts.
- **Add product** previews the available option groups and values for each category in both workspaces. Select a group to edit its values and default. While the editor stays open, switching back to a category restores its edited options. Only the current category's options are saved.
- **Admin → Home banners → Add banner** creates a new slide with English and Arabic copy. The three sample slides are editable too. Save the image, visibility and destination independently of each language's text. The arrows change position. Hiding every slide removes the carousel. Suppliers can propose banner copy through **Store pages** using the existing approval settings.
- **Store pages** in both dashboards controls [About us](http://127.0.0.1:5173/#/about) and [Privacy policy](http://127.0.0.1:5173/#/privacy). Choose a page and language, edit the title, introduction and body, then preview and publish that translation. Use a blank line between paragraphs. Plain text is displayed literally. Drafts survive switching between languages and pages inside this editor. Leaving Store pages discards unpublished edits. View page opens the published translation in a new tab.
- **Admin → Settings → Store accent color** applies Ocean, Teal or Iris to all three apps. Each header also has a light and dark mode button. Preferences and published content are shared only in the same browser profile and origin.
- [Shared design tokens](core/ui/tokens.css) define theme colors, typography, standard radii and spacing. Product shade swatches are independent of the interface palette. The privacy sample describes this local demo and requires review before any live use.

## Product details

Open [a composite](http://127.0.0.1:5173/#/product/D101) or [rotary files](http://127.0.0.1:5173/#/product/D106) for the standalone product view. [Research notes and demo limitations](docs/design/product-details.md) cover the selection controls and shared stock model.

## Product setup and sales

**Admin or Supplier → Packages & offers → Edit pricing** controls regular and offer prices for individual units and packs independently. Clear either offer to restore the regular price. Supplier submissions follow the existing approval settings. The [Packages](http://127.0.0.1:5173/#Packages) collection opens [pack selections](http://127.0.0.1:5173/#/product/D103/pack) directly. [Offers](http://127.0.0.1:5173/#Offers) includes discounted packs and singles.

**Also sell in packs** in both product editors creates one optional pack size and EGP price alongside individual sales. The [glove sample](http://127.0.0.1:5173/#/product/D103) sells one box of 100 gloves or a pack of ten boxes. The mask sample offers five boxes. All sizes and variants draw from the same base stock. Accounting counts the underlying units, with order value calculated from each purchased pack or single price. Changing or disabling a pack size invalidates affected cart lines without changing prior orders.

Both product editors offer category presets and custom options. Enter values separated by commas, then choose a default for each group. Up to eight groups with 32 values each share the listing's price and stock. The admin review queue shows submitted options. Removing a selection requires shoppers with that selection in their cart to remove the affected line before checkout.

Pick a sample or drop a single JPG, PNG or WebP file up to 5 MB into the photo area. Uploads are resized locally and stored with the demo data. This uses browser storage, so use sample images only. A full store rejects further writes with a warning.

Admin orders appear as cards that can be filtered by fulfillment stage. Open **Accounting** in either workspace for order values, delivered values, units and counts. Filter by inclusive UTC order dates or stage, and switch between product and order breakdowns. The report uses order-time item prices and quantities. It excludes other sellers' items from the supplier view of mixed orders. Existing orders without ownership snapshots use the original product's owner. The demo does not track collected payments, profit or payouts.

New demo stores include six example orders. Existing stores retain their order history. The reset action replaces all current demo changes.

## Supplier workflow

Both settings start enabled and apply to products, categories, banners and store pages. Admins can approve or reject shared changes in **Reviews**. Pending category and content edits leave the published version in place. Suppliers can read rejection feedback under **Categories** or **Store pages**. With review disabled, new supplier edits can immediately change shared store content, including the privacy page. Previously queued changes still require a decision.

 **Allow supplier submissions** controls supplier creation and editing. Pausing leaves already published items available. **Require admin approval** holds new submissions and edits for review. A resubmitted listing leaves the public catalog until approval. A rejection includes feedback. Disabling review publishes future submissions immediately and keeps the current queue intact.

## Structure

- `customer-web`, `admin-web` and `supplier-web` each have a React root and feature components. Vite builds three HTML entry points in a single build.
- `management/features` contains the shared listing tools and React Hook Form editor.
- `core/domain` defines Zod schemas and integer money calculations. `core/application` applies actions to copies of demo state. `core/data` owns sample data and storage. `core/ui` connects React to the store and contains shared styling, localization and components.
- `public` includes local generated product imagery. The supplied Kelancare assets in `public/brand` provide the light and dark logos, favicons and image loading placeholders. Legacy `dentora.*` storage keys preserve local data. The editor offers a choice of 12 sample photos.

This is a UI prototype. It has no backend, real role authorization, cross-device sync, payment processing or fulfillment. Use sample information only. The supplier UI is scoped to this prototype.

## Verification

Run `npm test` for the full automated suite, `npm run test:architecture` for import boundaries and `npm run build` for TypeScript and the production build. `npm run preview` serves the built files. See [test evidence](docs/development/TEST_EVIDENCE.md).
