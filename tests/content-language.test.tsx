import { it, expect } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

it("opens an Arabic preview from the English dashboard without overwriting the saved language", async () => {
  localStorage.setItem("dentora.language", "en");
  history.replaceState(null, "", "/?lang=ar#/privacy");
  const { Storefront } = await import("../customer-web/features/Storefront");
  const { ShopProvider } = await import("../core/ui/ShopProvider");
  render(
    <ShopProvider>
      <Storefront />
    </ShopProvider>,
  );
  expect(document.documentElement.dir).toBe("rtl");
  expect(
    screen.getByRole("heading", { level: 1, name: "سياسة الخصوصية" }),
  ).toBeTruthy();
  expect(localStorage.getItem("dentora.language")).toBe("en");
  fireEvent.click(screen.getByRole("button", { name: "English" }));
  expect(document.documentElement.dir).toBe("ltr");
  expect(location.search).toBe("");
  expect(location.hash).toBe("#/privacy");
  cleanup();
});
