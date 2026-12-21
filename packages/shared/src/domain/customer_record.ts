import { z } from "zod";

/**
 * The stored half of a customer, and the phone number that identifies one.
 *
 * The storefront has no account system: an order carries the buyer's name, phone, city and
 * address inline, and nothing is signed in. A customer is therefore not a row somebody creates,
 * it is the set of orders that share a phone number. Only the two things the shop decides for
 * itself — the status and the internal note — are stored (`customerRecordSchema`); the counts,
 * the spend and the addresses are derived on every read, so a new order updates the customer
 * without a second write and the two can never disagree.
 */

const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const EXTENDED_ARABIC_INDIC = "۰۱۲۳۴۵۶۷۸۹";

/** The Latin digits a typed value carries, so a phone typed in Arabic digits reads the same. */
function latinDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, (digit) => {
    const arabic = ARABIC_INDIC.indexOf(digit);
    return String(arabic >= 0 ? arabic : EXTENDED_ARABIC_INDIC.indexOf(digit));
  });
}

/** The digits a typed phone number carries, in Latin form, for matching one against another. */
export function phoneDigits(value: string): string {
  return latinDigits(value).replace(/\D/g, "");
}

/**
 * One phone number, one customer.
 *
 * The same clinic writes its number as 0100 000 0000, 01000000000, +201000000000 or
 * ٠١٠٠٠٠٠٠٠٠٠, and all of those are the same person. Everything that groups orders by buyer and
 * everything that refuses a blocked buyer goes through this key, so a second spelling cannot
 * open a second customer. Egyptian numbers are kept in their international form; a number that
 * is not Egyptian keeps the digits and prefix it was typed with.
 */
export function phoneKey(value: string): string {
  const digits = latinDigits(value).replace(/\D/g, "");
  if (!digits) return "";
  let national = digits;
  if (national.startsWith("00")) national = national.slice(2);
  // +20 10 0000 0000, 0020 10 …, 20 10 … : the same number with and without the trunk zero.
  if (national.startsWith("20") && national.length >= 11) return "+" + national;
  // A local number: 01000000000 (11 digits) or the mobile form without its zero.
  if (national.startsWith("0") && national.length >= 9)
    return "+20" + national.slice(1);
  if (national.startsWith("1") && national.length === 10) return "+20" + national;
  return "+" + national;
}

export const customerStatuses = ["active", "blocked"] as const;
export type CustomerStatus = (typeof customerStatuses)[number];

/**
 * The part of a customer the shop owns. Everything else about them is their orders.
 *
 * `phone` is the key the record is stored under, in the form `phoneKey` returns, so it cannot
 * drift away from the orders it describes.
 */
export const customerRecordSchema = z.object({
  phone: z.string().trim().min(1).max(24),
  status: z.enum(customerStatuses).default("active"),
  /** Staff-only. Never shown to the customer, and never printed on an order. */
  note: z.string().trim().max(300).default(""),
  /** When the status or the note last changed. */
  updatedAt: z.iso.datetime().optional(),
});
export type CustomerRecord = z.infer<typeof customerRecordSchema>;

/**
 * Whether this phone number is blocked.
 *
 * The checkout has no identity to check, so the phone number is the whole of the rule: a
 * blocked number cannot place an order. It is the number the person typed, so a blocked buyer
 * can still order under a number the shop has never seen — a limit of a storefront with no
 * accounts, not something this check can fix.
 */
export function blockedPhone(
  records: CustomerRecord[] | undefined,
  phone: string,
): boolean {
  const key = phoneKey(phone);
  if (!key) return false;
  return (records ?? []).some(
    (record) => record.phone === key && record.status === "blocked",
  );
}
