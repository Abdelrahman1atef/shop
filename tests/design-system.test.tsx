// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Button, Card, Facet, Select, Toolbar, ToolbarField } from "@shop/core/ui";

/**
 * DESIGN-SYSTEM: the primitives every screen builds from.
 *
 * These are the rules the three apps now depend on: one button with three sizes
 * and five variants, one card with one padding, one dropdown that is the app's
 * own menu rather than the browser's, and a toolbar that shares its width
 * between the controls in it.
 */

afterEach(cleanup);

const options = [
  { value: "Featured", label: "Featured" },
  { value: "Price low to high", label: "Price low to high" },
  { value: "Newest", label: "Newest" },
];

describe("DESIGN-SYSTEM button", () => {
  it("DESIGN-SYSTEM renders one height per size and keeps the legacy class", () => {
    render(
      <>
        <Button size="sm">Small</Button>
        <Button>Default</Button>
        <Button size="lg">Large</Button>
      </>,
    );
    const [small, regular, large] = screen.getAllByRole("button");
    expect(small.className).toContain("btn--sm");
    expect(regular.className).not.toContain("btn--sm");
    expect(regular.className).not.toContain("btn--lg");
    expect(large.className).toContain("btn--lg");
    // The old class name rides along, so a screen that writes className="primary"
    // and one that renders <Button variant="primary"> measure the same.
    expect(regular.className).toContain("primary");
  });

  it("DESIGN-SYSTEM carries every variant and an icon-only square", () => {
    const { container } = render(
      <>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button variant="text">Text</Button>
        <Button variant="secondary" iconOnly aria-label="Actions">
          •••
        </Button>
      </>,
    );
    expect(container.querySelector(".btn--secondary.secondary")).toBeTruthy();
    expect(container.querySelector(".btn--ghost")).toBeTruthy();
    expect(container.querySelector(".btn--danger.danger")).toBeTruthy();
    expect(container.querySelector(".btn--text.text-link")).toBeTruthy();
    expect(container.querySelector(".btn--icon")).toBeTruthy();
  });

  it("DESIGN-SYSTEM stops a second press while the action runs", () => {
    const run = vi.fn();
    render(
      <Button loading onClick={run}>
        Saving
      </Button>,
    );
    const button = screen.getByRole("button");
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(button);
    expect(run).not.toHaveBeenCalled();
  });
});

describe("DESIGN-SYSTEM card", () => {
  it("DESIGN-SYSTEM renders one card with the sizes the screens ask for", () => {
    const { container } = render(
      <>
        <Card>Default</Card>
        <Card size="compact">Compact</Card>
        <Card size="flush">Flush</Card>
        <Card as="article" interactive>
          Interactive
        </Card>
      </>,
    );
    expect(container.querySelectorAll(".card").length).toBe(4);
    expect(container.querySelector(".card--compact")).toBeTruthy();
    expect(container.querySelector(".card--flush")).toBeTruthy();
    expect(container.querySelector("article.card--interactive")).toBeTruthy();
  });
});

describe("DESIGN-SYSTEM select", () => {
  const mount = (value = "Featured") => {
    const onChange = vi.fn();
    render(
      <Select
        label="Sort by"
        caption="Sort by"
        value={value}
        onChange={onChange}
        options={options}
      />,
    );
    return { onChange, combobox: screen.getByRole("combobox", { name: "Sort by" }) };
  };

  it("DESIGN-SYSTEM opens on a press and chooses on a press", () => {
    const { onChange, combobox } = mount();
    expect(combobox.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(combobox);
    expect(combobox.getAttribute("aria-expanded")).toBe("true");
    const list = screen.getByRole("listbox", { name: "Sort by" });
    expect(list).toBeTruthy();
    fireEvent.click(screen.getByRole("option", { name: "Newest" }));
    expect(onChange).toHaveBeenCalledWith("Newest");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("DESIGN-SYSTEM walks the list with the keyboard and chooses with Enter", () => {
    const { onChange, combobox } = mount();
    fireEvent.keyDown(combobox, { key: "ArrowDown" });
    expect(combobox.getAttribute("aria-expanded")).toBe("true");
    // It opens on the value it is showing, then Down moves one on.
    fireEvent.keyDown(combobox, { key: "ArrowDown" });
    const active = combobox.getAttribute("aria-activedescendant");
    expect(active).toBeTruthy();
    fireEvent.keyDown(combobox, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("Price low to high");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("DESIGN-SYSTEM closes on Escape without choosing and keeps focus on the trigger", () => {
    const { onChange, combobox } = mount();
    fireEvent.keyDown(combobox, { key: "Enter" });
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.keyDown(combobox, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(combobox);
  });

  it("DESIGN-SYSTEM jumps to a typed letter and marks the current option", () => {
    const { combobox } = mount();
    fireEvent.keyDown(combobox, { key: "n" });
    expect(combobox.getAttribute("aria-expanded")).toBe("true");
    const selected = screen.getByRole("option", { name: "Featured" });
    expect(selected.getAttribute("aria-selected")).toBe("true");
  });

  it("DESIGN-SYSTEM does nothing while it is disabled", () => {
    render(
      <Select
        label="Sort by"
        value="Featured"
        onChange={() => {}}
        options={options}
        disabled
      />,
    );
    const combobox = screen.getByRole("combobox", { name: "Sort by" });
    fireEvent.click(combobox);
    expect(combobox.getAttribute("aria-expanded")).toBe("false");
    expect(combobox.getAttribute("aria-disabled")).toBe("true");
  });
});

describe("DESIGN-SYSTEM toolbar", () => {
  it("DESIGN-SYSTEM is one named group with labelled fields", () => {
    render(
      <Toolbar label="Sort and filter products">
        <ToolbarField label="Brand">field</ToolbarField>
        <ToolbarField label="Price" wide>
          wide
        </ToolbarField>
      </Toolbar>,
    );
    const group = screen.getByRole("group", { name: "Sort and filter products" });
    expect(group.className).toContain("toolbar");
    expect(screen.getByText("Brand")).toBeTruthy();
    expect(group.querySelectorAll(".toolbar__field").length).toBe(2);
    expect(group.querySelector(".toolbar__field--wide")).toBeTruthy();
  });

  it("DESIGN-SYSTEM gives a facet a heading that opens and closes it", () => {
    render(
      <Facet title="Brand" count={12}>
        options
      </Facet>,
    );
    const head = screen.getByRole("button", { name: /Brand/ });
    expect(head.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(head);
    expect(head.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("options")).toBeNull();
  });
});
