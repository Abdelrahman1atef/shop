-- The district's delivery fee, charged once per order and kept out of the shipments' fees so it
-- can be shown and audited on its own line. Existing orders keep 0: they were priced before the
-- fee was charged, and rewriting a placed order's total would change what a buyer agreed to.
ALTER TABLE `Order` ADD COLUMN `districtFee` BIGINT NOT NULL DEFAULT 0;
