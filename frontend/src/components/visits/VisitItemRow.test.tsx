import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, expect, vi } from "vitest";
import { VisitItemRow } from "./VisitItemRow";
import { emptyItemRow, type VisitItemRowValue } from "../../schemas/visit";

beforeEach(() => {
  localStorage.clear();
});

function Harness({ onChange = vi.fn(), onRemove = vi.fn() }: { onChange?: (v: VisitItemRowValue) => void; onRemove?: () => void }) {
  const [value, setValue] = useState<VisitItemRowValue>(emptyItemRow());
  return (
    <VisitItemRow
      index={0}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
      onRemove={onRemove}
    />
  );
}

test("shows name and price; details stay collapsed", () => {
  render(<Harness />);

  expect(screen.getByRole("textbox", { name: "Item 1" })).toBeInTheDocument();
  expect(screen.getByLabelText("Price of item 1")).toBeInTheDocument();
  expect(screen.queryByRole("radiogroup", { name: "Rating" })).not.toBeInTheDocument();
  expect(screen.queryByText("Would you order it again?")).not.toBeInTheDocument();
});

test("edits name and price through onChange", () => {
  const onChange = vi.fn();
  render(<Harness onChange={onChange} />);

  fireEvent.change(screen.getByRole("textbox", { name: "Item 1" }), { target: { value: "Pastel" } });
  fireEvent.change(screen.getByLabelText("Price of item 1"), { target: { value: "12.5" } });

  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ name: "Pastel", price: "12.5" }));
});

test("details reveal type, rating, comments, order-again and photo, nothing pre-selected", () => {
  const onChange = vi.fn();
  render(<Harness onChange={onChange} />);

  fireEvent.click(screen.getByRole("button", { name: "Details" }));

  expect(screen.getByRole("radiogroup", { name: "Rating" })).toBeInTheDocument();
  expect(screen.getByLabelText("Comments")).toBeInTheDocument();
  expect(screen.getByText("Type")).toBeInTheDocument();
  expect(screen.getByText("Photo")).toBeInTheDocument();
  const again = screen.getByRole("radiogroup", { name: "Would you order it again?" });
  screen.getAllByRole("radio").forEach((radio) => expect(radio).toHaveAttribute("aria-checked", "false"));

  fireEvent.click(screen.getByRole("radio", { name: "Yes" }));
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ would_order_again: true }));
  fireEvent.click(screen.getByRole("radio", { name: "Yes" }));
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ would_order_again: null }));
  expect(again).toBeInTheDocument();
});

test("remove button calls onRemove without a dialog", () => {
  const onRemove = vi.fn();
  render(<Harness onRemove={onRemove} />);

  fireEvent.click(screen.getByRole("button", { name: "Remove item 1" }));

  expect(onRemove).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
