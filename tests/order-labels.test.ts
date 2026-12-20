import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { stages } from "@shop/shared/domain/shop";
import { orderHistoryFilters } from "@shop/shared/features/orders/data/model/enums/order_scopes";

/**
 * ORDER-LABELS: the customer app renders an order's stage through t(order.stage),
 * so the stage never appears as a literal and the key scan in i18n_keys.test.ts
 * cannot see it. These labels live in the shared base bundle because the orders
 * feature is reachable from the storefront and the staff apps alike.
 */
const base = JSON.parse(
  readFileSync(resolve(__dirname, "../packages/core/src/i18n/ar.base.json"), "utf8"),
) as Record<string, string>;

const everyStage = [...stages, "Receipt confirmed", "Cancelled"];

/** The statuses a return moves through, rendered through `t(entry.status)`. */
const returnStatuses = ["Requested", "Accepted", "Rejected", "Received"];

describe("order stage labels", () => {
  it("names every stage the storefront can display", () => {
    for (const stage of everyStage) {
      expect(base[stage], `missing Arabic label for ${stage}`).toBeTruthy();
      expect(base[stage], `${stage} still renders its English key`).not.toBe(stage);
    }
  });

  it("names every order history filter", () => {
    for (const filter of orderHistoryFilters) {
      expect(base[filter], `missing Arabic label for ${filter}`).toBeTruthy();
      expect(base[filter], `${filter} still renders its English key`).not.toBe(filter);
    }
  });

  it("names every return status the order page can display", () => {
    for (const status of returnStatuses) {
      expect(base[status], `missing Arabic label for ${status}`).toBeTruthy();
      expect(base[status], `${status} still renders its English key`).not.toBe(status);
    }
  });

  it("keeps the four journey steps distinct", () => {
    const labels = everyStage.map((stage) => base[stage]);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
