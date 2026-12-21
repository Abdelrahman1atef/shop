# MySQL notes for the marketplace schema

Read this before changing `apps/api/prisma/schema.prisma`. Everything here is a MySQL
consequence that is easy to undo by accident and expensive to notice months later.

## `packSize` is `NOT NULL DEFAULT 0`, not nullable

`Offer` has `@@unique([productId, supplierId, packSize])`. MySQL treats every `NULL` as distinct,
so with a nullable `packSize` the same seller could hold two "single unit" offers on the same
product and the unique key would not stop it. `0` means "single unit"; a pack is `>= 2`.

When reading: `packSize === 0` is the single unit, and the API projects it as `packSize: null` in
the contract so the screens keep the shape they already have.

## Long text needs `@db.Text`

Prisma maps an unbounded `String` to `VARCHAR(191)` on MySQL, and a longer value is silently
truncated by the server (or rejected in strict mode, which is worse because it is not
consistent). Twelve fields carry `@db.Text` today: product descriptions, notes, proposal
summaries and rejections, case decision notes, addresses, supplier policy and return policy,
review text, payment links and instructions, and the idempotency route.

Adding a field that a person types into means adding `@db.Text`. The list is greppable:

    grep -n "@db.Text" apps/api/prisma/schema.prisma

## No defaults on JSON columns

Prisma refuses `@default("[]")` on a MySQL `JSON` column. `Product.specs`,
`ProductOptionGroup.values`, `HomeSection.content` and `StorePage.blocks` are therefore
`JSON NOT NULL` with no default, and the application writes the empty value on insert. Do not
"fix" this with a string default: it will not migrate.

## The collation is case-insensitive

MySQL's default collation (`utf8mb4_0900_ai_ci` on MySQL 8, `utf8mb4_unicode_ci` on the MariaDB
used for local development) compares without case. That is what we want for `User.email`, and it
also means `sku`-style codes and product names are compared case-insensitively by any `WHERE` or
unique index over them. If a future field must be case-sensitive, it needs an explicit
`COLLATE utf8mb4_bin` on the column, not a workaround in the query.

## No partial indexes

Postgres could index "published offers only". MySQL cannot, so a filtered read is a query over an
ordinary composite index (`Offer(productId, status)`, `Offer(supplierId, status)`), and any
"published only" rule lives in the query and in a test, never in the index.

## Money

`BIGINT` piastres everywhere, never `DECIMAL`, never `FLOAT`. Prisma maps `BigInt` to a JS
`BigInt`; the API converts to `number` at the projection boundary (safe well past any amount this
shop can produce) and the contract validates it as an integer.

## Engines and locking

InnoDB, which is Prisma's default on MySQL. Stock reservation uses `SELECT ... FOR UPDATE` inside
a transaction and is proven by a concurrent test, because a lock that silently is not taken is
indistinguishable from one that works until two people buy the last unit.

## Local development uses MariaDB

The development sandbox has no MySQL server binary, so local work runs MariaDB 11.4, which speaks
the same protocol and the same InnoDB engine. Two known divergences: MariaDB has no
`utf8mb4_0900_ai_ci` (local databases use `utf8mb4_unicode_ci`), and JSON default handling differs
slightly. CI runs the real thing (`mysql:8` service container) and is the authority for anything
collation- or engine-sensitive.
