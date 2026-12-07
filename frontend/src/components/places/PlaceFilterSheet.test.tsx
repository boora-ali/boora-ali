import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import { PlaceFilterSheet } from "./PlaceFilterSheet";

function setup(filters = {}) {
  const onApply = vi.fn();
  render(<PlaceFilterSheet open onOpenChange={vi.fn()} filters={filters} onApply={onApply} />);
  return onApply;
}

test("'Great only' chip applies min_rating 8", async () => {
  const onApply = setup();
  fireEvent.click(screen.getByRole("button", { name: "Great only" }));
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await waitFor(() => expect(onApply).toHaveBeenCalled());
  expect(onApply).toHaveBeenCalledWith(expect.objectContaining({ min_rating: 8 }));
});

test("'Ok or better' chip applies min_rating 5", async () => {
  const onApply = setup();
  fireEvent.click(screen.getByRole("button", { name: "Ok or better" }));
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await waitFor(() => expect(onApply).toHaveBeenCalled());
  expect(onApply).toHaveBeenCalledWith(expect.objectContaining({ min_rating: 5 }));
});

test("clicking the active chip again clears the filter", async () => {
  const onApply = setup({ min_rating: 8 });
  fireEvent.click(screen.getByRole("button", { name: "Great only" }));
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await waitFor(() => expect(onApply).toHaveBeenCalled());
  expect(onApply.mock.calls[0][0]).not.toHaveProperty("min_rating");
});
