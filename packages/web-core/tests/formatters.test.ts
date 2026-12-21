import { describe, expect, it } from "vitest";
import { createCoreConfig } from "../src/config/core_config";
import {
  createFormatters,
  parseMinorUnits,
  sumMinorUnits,
  toDigitSet,
  wallClockParts,
} from "../src/config/formatters";

const config = createCoreConfig({
  languages: {
    en: { locale: "en-US", direction: "ltr", digits: "locale" },
    ar: { locale: "ar-EG", direction: "rtl", digits: "locale" },
    "ar-latin": { locale: "ar-EG", direction: "rtl", digits: "latin" },
    "en-arabic": { locale: "en-US", direction: "ltr", digits: "arabic-indic" },
  },
  defaultLanguage: "ar",
  currency: "EGP",
  timeZone: "Africa/Cairo",
});

describe("core config", () => {
  it("refuses a default language with no profile", () => {
    expect(() => createCoreConfig({ defaultLanguage: "fr" })).toThrow(/no profile/);
  });

  it("merges overrides without dropping sibling values", () => {
    const merged = createCoreConfig({ api: { timeoutMs: 1000 } });
    expect(merged.api.timeoutMs).toBe(1000);
    expect(merged.api.getRetries).toBe(2);
    expect(merged.app.storagePrefix).toBe("webcore");
  });
});

describe("formatters", () => {
  it("lets Intl choose digits when the profile says locale", () => {
    const ar = createFormatters(config, "ar");
    expect(ar.number(4384)).toBe("٤٬٣٨٤");
    expect(createFormatters(config, "en").number(4384)).toBe("4,384");
  });

  it("forces a digit shape when the profile asks for one", () => {
    expect(createFormatters(config, "en-arabic").number(4384)).toBe("٤٬٣٨٤");
    expect(createFormatters(config, "ar-latin").number(4384)).toBe("4,384");
  });

  it("formats money from integer minor units, with the currency it was given", () => {
    const money = createFormatters(config, "en").money(1999);
    expect(money).toContain("19.99");
    expect(money).toContain("EGP");
    expect(createFormatters(config, "en").money(2000)).toContain("20");
  });

  it("drops the fraction only when it is zero, and obeys an explicit request", () => {
    const en = createFormatters(config, "en");
    expect(en.money(2000, { decimals: "always" })).toContain("20.00");
    expect(en.money(1999, { decimals: "never" })).toContain("20");
  });

  it("formats dates in the configured zone, not the device zone", () => {
    const en = createFormatters(config, "en");
    const text = en.date("2026-01-01T22:30:00Z", { dateStyle: "short", timeStyle: "short" });
    expect(text).toContain("1/2/26");
    expect(text).toContain("12:30");
  });

  it("fills a pattern with the locale's own digits, so a product rule can win over a locale", () => {
    const en = createFormatters(config, "en");
    const ar = createFormatters(config, "ar");
    expect(en.date("2026-12-20", { pattern: "dd/MM/yyyy", timeZone: "UTC" })).toBe("20/12/2026");
    expect(ar.date("2026-12-20", { pattern: "dd/MM/yyyy", timeZone: "UTC" })).toBe("٢٠/١٢/٢٠٢٦");
    expect(en.date("2026-12-05", { pattern: "dd/MM", timeZone: "UTC" })).toBe("05/12");
    expect(ar.date("2026-12-05", { pattern: "dd/MM", timeZone: "UTC" })).toBe("٠٥/١٢");
  });

  it("keeps the UTC day of a timestamp when the pattern asks for UTC", () => {
    const en = createFormatters(config, "en");
    expect(en.date("2026-12-19T22:30:00.000Z", { pattern: "dd/MM/yyyy", timeZone: "UTC" })).toBe("19/12/2026");
    expect(en.date("2026-12-19T22:30:00.000Z", { pattern: "HH:mm", timeZone: "UTC" })).toBe("22:30");
    expect(createFormatters(config, "ar").date("2026-12-19T22:30:00.000Z", { pattern: "HH:mm", timeZone: "UTC" })).toBe("٢٢:٣٠");
  });

  it("drops the pad only where the pattern has one letter", () => {
    const en = createFormatters(config, "en");
    expect(en.date("2026-01-05", { pattern: "d/M/yyyy", timeZone: "UTC" })).toBe("5/1/2026");
  });

  it("returns an empty string for an unparseable date instead of Invalid Date", () => {
    expect(createFormatters(config, "en").date("not a date")).toBe("");
  });
});

describe("wall clock", () => {
  it("reads the day a city is on, not the day UTC is on", () => {
    // 02:30 UTC on 1 January is still 31 December in Los Angeles.
    expect(wallClockParts("2026-01-01T02:30:00Z", { timeZone: "America/Los_Angeles" })).toMatchObject({
      year: "2025",
      month: "12",
      day: "31",
      hour: "18",
      minute: "30",
    });
    // And it is the evening before in New York too, which is west of UTC.
    expect(wallClockParts("2026-06-15T02:30:00Z", { timeZone: "America/New_York" })).toMatchObject({
      day: "14",
      hour: "22",
      minute: "30",
    });
  });

  it("follows the zone across a daylight-saving boundary", () => {
    // Cairo is UTC+2 in winter and UTC+3 after the April change. These two
    // instants are three hours apart in UTC and four hours apart on the wall.
    expect(wallClockParts("2026-04-23T21:30:00Z", { timeZone: "Africa/Cairo" })).toMatchObject({
      day: "23",
      hour: "23",
      minute: "30",
    });
    expect(wallClockParts("2026-04-24T00:30:00Z", { timeZone: "Africa/Cairo" })).toMatchObject({
      day: "24",
      hour: "03",
      minute: "30",
    });
    expect(wallClockParts("2026-01-15T10:00:00Z", { timeZone: "Africa/Cairo" })).toMatchObject({
      hour: "12",
    });
  });

  it("keeps the locale's digits when it is asked for them", () => {
    const parts = wallClockParts("2026-12-20T22:30:00Z", {
      timeZone: "UTC",
      locale: "ar-EG",
      numberingSystem: "arab",
    });
    expect(parts).toMatchObject({ year: "٢٠٢٦", month: "١٢", day: "٢٠", hour: "٢٢" });
  });

  it("returns nothing for an instant that is not a date", () => {
    expect(wallClockParts("not a date")).toBeUndefined();
    expect(wallClockParts("20/12/2026")).toBeUndefined();
  });
});

describe("money arithmetic", () => {
  it("parses typed money into integer minor units without float multiplication", () => {
    expect(parseMinorUnits("19.99")).toBe(1999);
    expect(parseMinorUnits("0.05")).toBe(5);
    expect(parseMinorUnits("1,200.5")).toBe(120050);
    expect(parseMinorUnits("19.999")).toBeUndefined();
    expect(parseMinorUnits("-4")).toBeUndefined();
    expect(parseMinorUnits("abc")).toBeUndefined();
  });

  it("sums in minor units, so 0.1 + 0.2 never shows up", () => {
    expect(sumMinorUnits([{ unitMinor: 10, quantity: 1 }, { unitMinor: 20, quantity: 1 }])).toBe(30);
  });

  it("converts digit shapes and their separators in both directions", () => {
    expect(toDigitSet("2,026", "arabic-indic")).toBe("٢٬٠٢٦");
    expect(toDigitSet("٢٬٠٢٦", "latin")).toBe("2,026");
  });
});
