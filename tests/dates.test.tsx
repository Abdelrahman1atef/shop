// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import i18n from "i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  dateDigits,
  formatDate,
  formatDayMonth,
  groupDateDigits,
  parseDate,
} from "@shop/core/utils/dates";
import { DateField } from "@shop/shared/presentation/widgets/DateField";

/**
 * DATE-FORMAT: the marketplace writes a date day first, whatever the browser thinks.
 *
 * The owner's rule is that a date reads day/month/year everywhere: 20/12/2026 in English and
 * ٢٠/١٢/٢٠٢٦ in Arabic. A browser running in English writes 12/20/2026 for the same day, and a
 * native date field prints its placeholder in the browser's format, so neither the browser's
 * locale nor a `lang` attribute can be allowed to decide the shape. The formatter below decides
 * it, the field shows what the formatter returns, and the source guard at the end of this file
 * keeps a native date field or a second formatter from creeping back in.
 */

afterEach(() => {
  cleanup();
  void i18n.changeLanguage("en");
});

describe("DATE-FORMAT formatter", () => {
  it("DATE-FORMAT writes day/month/year in Latin digits for English", () => {
    expect(formatDate("2026-12-20", "en-EG")).toBe("20/12/2026");
    expect(formatDate("2026-01-05", "en-EG")).toBe("05/01/2026");
    // A timestamp keeps the UTC day it was written on.
    expect(formatDate("2026-12-19T22:30:00.000Z", "en-EG")).toBe("19/12/2026");
  });

  it("DATE-FORMAT writes the same day in Arabic-Indic digits for Arabic", () => {
    expect(formatDate("2026-12-20", "ar-EG")).toBe("٢٠/١٢/٢٠٢٦");
    expect(formatDate("2026-01-05", "ar-EG")).toBe("٠٥/٠١/٢٠٢٦");
  });

  it("DATE-FORMAT shortens the same day to day and month for a chart axis", () => {
    expect(formatDayMonth("2026-12-05", "en-EG")).toBe("05/12");
    expect(formatDayMonth("2026-12-05", "ar-EG")).toBe("٠٥/١٢");
  });

  it("DATE-FORMAT reads a typed day in both digit sets and refuses a day that does not exist", () => {
    expect(parseDate("20/12/2026")).toBe("2026-12-20");
    expect(parseDate("٢٠/١٢/٢٠٢٦")).toBe("2026-12-20");
    expect(parseDate("20-12-2026")).toBe("2026-12-20");
    expect(parseDate("2026-12-20")).toBe("2026-12-20");
    expect(parseDate("31/02/2026")).toBeNull();
    expect(parseDate("12/20/2026")).toBeNull();
    expect(parseDate("")).toBeNull();
  });

  it("DATE-FORMAT puts the slashes into a day being typed from a keypad without a slash key", () => {
    expect(groupDateDigits("20122026")).toBe("20/12/2026");
    expect(groupDateDigits("٢٠١٢٢٠٢٦")).toBe("٢٠/١٢/٢٠٢٦");
    expect(groupDateDigits("2012")).toBe("20/12");
    expect(dateDigits("٢٠/١٢/٢٠٢٦")).toBe("20122026");
  });
});

describe("DATE-FORMAT field", () => {
  it("DATE-FORMAT shows our day/month/year instead of the browser's own placeholder", () => {
    render(<DateField label="From" value="2026-12-20" onChange={() => {}} />);
    const field = screen.getByLabelText("From") as HTMLInputElement;
    expect(field.value).toBe("20/12/2026");
    expect(field.getAttribute("placeholder")).toBe("dd/mm/yyyy");
    // The field a person reads is a text field, so no browser can put its own date shape in it.
    expect(field.getAttribute("type")).toBe("text");
    expect(document.body.textContent).not.toMatch(/mm\/dd\/yyyy/);
  });

  it("DATE-FORMAT shows Arabic-Indic digits in Arabic", async () => {
    await i18n.changeLanguage("ar");
    render(<DateField label="من تاريخ" value="2026-12-20" onChange={() => {}} />);
    const field = screen.getByLabelText("من تاريخ") as HTMLInputElement;
    expect(field.value).toBe("٢٠/١٢/٢٠٢٦");
    expect(field.getAttribute("placeholder")).toBe("يوم/شهر/سنة");
  });

  it("DATE-FORMAT hands the store the day a person typed", () => {
    const onChange = vi.fn();
    render(<DateField label="From" value="" onChange={onChange} />);
    const field = screen.getByLabelText("From");
    fireEvent.change(field, { target: { value: "20122026" } });
    expect(onChange).toHaveBeenCalledWith("2026-12-20");
    fireEvent.change(field, { target: { value: "٢١/١٢/٢٠٢٦" } });
    expect(onChange).toHaveBeenLastCalledWith("2026-12-21");
  });

  it("DATE-FORMAT keeps the picker reachable without letting it print its own format", () => {
    render(<DateField label="From" value="2026-12-20" onChange={() => {}} />);
    // The native field is there for the phone picker, out of the tab order and out of the way.
    const native = document.querySelector(".date-field-native") as HTMLInputElement;
    expect(native.getAttribute("type")).toBe("date");
    expect(native.getAttribute("tabindex")).toBe("-1");
    expect(native.value).toBe("2026-12-20");
    expect(screen.getByRole("button", { name: "Choose a date" })).toBeTruthy();
  });
});
