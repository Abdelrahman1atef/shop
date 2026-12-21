import { it, expect } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

it("opens an Arabic preview from the English dashboard without overwriting the saved language", async () => {
  localStorage.setItem("dentora.language", "en");
  history.replaceState(null, "", "/?lang=ar#/privacy");
  const { Storefront } = await import("../apps/customer-web/src/App");
  render(
      <Storefront />
  );
  expect(document.documentElement.dir).toBe("rtl");
  expect(
    await screen.findByRole("heading", { level: 1, name: "سياسة الخصوصية" }),
  ).toBeTruthy();
  expect(localStorage.getItem("dentora.language")).toBe("en");
  fireEvent.click(await screen.findByRole("button", { name: "English" }));
  expect(document.documentElement.dir).toBe("ltr");
  expect(location.search).toBe("");
  expect(location.hash).toBe("#/privacy");
  cleanup();
});
