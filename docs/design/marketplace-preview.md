# Kelancare marketplace design preview

The approved design plan of 19 December 2026 covers a frontend exploration. The first approval milestone connects ten screens across the three existing Vite entry points. All prices, coverage, delivery dates, stock, permissions, verification documents and financial figures are examples. They establish no production rules.

## Approval screens

| Screen | Local route | Sample interaction |
| --- | --- | --- |
| Customer home | `/#/market` | Compare the delivered prices of a composite in Cairo. |
| Product | `/#/market/item/0-0-1-0-0` | Choose a shade, presentation and package. Compare Nile Supply, Cairo Dental and Delta Dental. |
| Supplier storefront | `/#/market/suppliers/1` | Check coverage and policies, favorite a supplier and explore its offers. |
| Cart | `/#/market/cart` | Review individual delivery charges and confirm one simulated order. |
| Buy Again | `/#/market/again` | Compare past and current prices. An unavailable rotary file links to alternatives without replacing the original. |
| Supplier dashboard | `/supplier/#/market` | Switch suppliers and inspect today's shipment and listing queues. |
| Offer editor | `/supplier/#/market/products` | Match a product by reference or barcode, edit one configuration or submit a proposal for review. |
| Admin dashboard | `/admin/#/market` | Open an urgent task and review shipment, supplier or catalog status. |
| Supplier verification | `/admin/#/market/applications` | Inspect sample documents or return a submission with feedback. |
| People | `/admin/#/market/people` | Compare Dr Salma's personal and clinic memberships, preview permissions and simulate invitations. |

## Connected scenarios

- In the supplier portal, select Cairo Dental and change the default Filtek price. The customer cart requires acceptance of the new price. Stock below the requested quantity blocks confirmation. The sample order K-2048 includes a delivered shipment and a delayed one. A return appears under the corresponding supplier and in admin Commerce.
- Supplier Storefront includes sample onboarding and store-specific coverage. A submission appears in admin Marketplace. Catalog proposals and their feedback appear under Products. Review changes only the proposal status. The six master products stay fixed for this design milestone.
- The customer store includes comparison with a differences filter, price targets, replenishment reminders, saved lists, clinic requests, editable kits, student collections, rewards and learning samples. No reminder, invitation or alert sends a message.
- The management directories provide search, status filters, sorting, page selection, bulk review and record dialogs. Shipment queues also support simulated bulk advancement. Marketing, content, operations, governance settings, support and financial reporting are representative records, not complete management systems.

## Isolation and verification

Use the same origin and profile across the three previews. A Zod-validated sample snapshot lives in `kelancare.market.preview.1`. The reset icon in the simulation strip restores just that snapshot. Storage failure shows a retry message. Shared storage is visible to all three previews and provides no security isolation or transactional guarantees. The previews do not invoke the single-seller command handler, contact a service, process money, send messages or update real accounts or stock.

The existing build, architecture and app boundaries remain in place. The shared preview uses the existing tokens, photo sheets, logo, dialog, language and appearance controls. Automated scenarios live in `tests/market.test.tsx`. See [verification evidence](../development/TEST_EVIDENCE.md). Independent builds, deployments, backend changes, identity enforcement and production business decisions remain deferred.
