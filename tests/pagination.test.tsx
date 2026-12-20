import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  Pagination,
  lastPage,
  pageItems,
} from "@shop/shared/presentation/widgets/Pagination";

afterEach(cleanup);

it("PAGINATION draws every page while there are few, and gaps around the current one after", () => {
  expect(pageItems(0, 1)).toEqual([0]);
  expect(pageItems(2, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  // 200 pages: first, the neighbours, a gap, and the last.
  expect(pageItems(0, 200)).toEqual([0, 1, "gap", 199]);
  expect(pageItems(100, 200)).toEqual([0, "gap", 99, 100, 101, "gap", 199]);
  expect(pageItems(199, 200)).toEqual([0, "gap", 198, 199]);
});

it("PAGINATION never reports a last page below the first", () => {
  expect(lastPage(0, 25)).toBe(0);
  expect(lastPage(25, 25)).toBe(0);
  expect(lastPage(5000, 25)).toBe(199);
});

it("PAGINATION shows the visible range and the total, and pages by the shared control", () => {
  const onPage = vi.fn();
  render(<Pagination page={0} pageSize={25} total={5000} onPage={onPage} />);
  // 1–25 of 5,000, with the numbers marked left-to-right inside the Arabic-capable layout.
  const range = document.querySelector(".pagination-range")!;
  expect(range.textContent).toContain("1–25");
  expect(range.textContent).toContain("5,000");
  expect(range.querySelectorAll('bdi[dir="ltr"]')).toHaveLength(3);
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  expect(onPage).toHaveBeenCalledWith(1);
  fireEvent.click(screen.getByRole("button", { name: "Last page" }));
  expect(onPage).toHaveBeenCalledWith(199);
  fireEvent.click(screen.getByRole("button", { name: "Page 2" }));
  expect(onPage).toHaveBeenCalledWith(1);
  // First and previous are inert on the first page.
  expect(screen.getByRole("button", { name: "Previous page" })).toHaveProperty(
    "disabled",
    true,
  );
});

it("PAGINATION clamps a page that the total no longer has", () => {
  const onPage = vi.fn();
  render(<Pagination page={7} pageSize={25} total={50} onPage={onPage} />);
  expect(onPage).toHaveBeenCalledWith(1);
  // The current page is the last real one, and it is the one marked as current.
  expect(
    screen.getByRole("button", { name: "Page 2" }).getAttribute("aria-current"),
  ).toBe("page");
  expect(screen.getByRole("button", { name: "Next page" })).toHaveProperty(
    "disabled",
    true,
  );
});

it("PAGINATION offers a page size that is reported back", () => {
  const onPageSize = vi.fn();
  render(
    <Pagination
      page={0}
      pageSize={25}
      total={5000}
      onPage={() => undefined}
      onPageSize={onPageSize}
    />,
  );
  fireEvent.change(screen.getByLabelText("Rows per page"), {
    target: { value: "50" },
  });
  expect(onPageSize).toHaveBeenCalledWith(50);
});
