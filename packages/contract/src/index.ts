/**
 * The contract between the marketplace API and the three web apps.
 *
 * Every schema here is the one truth for a request body, a query or a response: the API parses
 * with it and the apps validate with it, so a change breaks `tsc -b` on both sides at once
 * rather than surfacing as a missing field in a screen.
 */
export * from "./envelope.js";
export * from "./money.js";
export * from "./pagination.js";
export * from "./identity.js";
export * from "./catalogue.js";
export * from "./cart.js";
export * from "./orders.js";
export * from "./suppliers.js";
export * from "./admin.js";
