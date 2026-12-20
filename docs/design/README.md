# Design documents

Why the three apps look the way they do. Start with the decisions: everything else follows from
them.

| Document | What it answers |
| --- | --- |
| [decisions.md](decisions.md) | The product decisions of 20 December 2026, each with its reason, what it ruled out, and the code that carries it |
| [data-model.md](data-model.md) | The snapshot, suppliers and the registry, offers keyed `productId@supplier`, packs and bundles, shipments and per-supplier fees, returns, the migration and its conflict queue, storage and paging |
| [ui-states.md](ui-states.md) | `StatePanel`, the skeletons, `ScreenState`, `AppErrorBoundary`, `RouteErrorView`, `ShopGate`, the spacing scale, the layout classes and the breakpoints |
| [routes.md](routes.md) | Every route in the three apps, and what is no longer one |
| [marketplace-preview.md](marketplace-preview.md) | The marketplace preview that was removed, and why its data module stayed |
| [product-details.md](product-details.md) | The catalogue research behind the option controls, and the demo boundaries around them |

The documentation front door, including the development records, is [../README.md](../README.md).
