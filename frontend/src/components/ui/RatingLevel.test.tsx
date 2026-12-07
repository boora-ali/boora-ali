import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { vi } from "vitest";
import { RatingLevel } from "./RatingLevel";

function Wrapper({ initial = null }: { initial?: number | null }) {
  const [v, setV] = useState<number | null>(initial);
  return <RatingLevel label="Rating" name="r" value={v} onChange={setV} />;
}

test("starts with nothing selected", () => {
  render(<RatingLevel label="Rating" name="r" value={null} onChange={() => {}} />);
  expect(screen.getByRole("radiogroup", { name: "Rating" })).toBeInTheDocument();
  expect(screen.getAllByRole("radio")).toHaveLength(3);
  screen.getAllByRole("radio").forEach((r) => expect(r).toHaveAttribute("aria-checked", "false"));
});

test("clicking an option selects it", async () => {
  const onChange = vi.fn();
  render(<RatingLevel label="Rating" name="r" value={null} onChange={onChange} />);
  await userEvent.click(screen.getByRole("radio", { name: "Great" }));
  expect(onChange).toHaveBeenCalledWith(9);
});

test("clicking the selected option clears it", async () => {
  const onChange = vi.fn();
  render(<RatingLevel label="Rating" name="r" value={9} onChange={onChange} />);
  expect(screen.getByRole("radio", { name: "Great" })).toHaveAttribute("aria-checked", "true");
  await userEvent.click(screen.getByRole("radio", { name: "Great" }));
  expect(onChange).toHaveBeenCalledWith(null);
});

test("arrow keys move selection", async () => {
  render(<Wrapper initial={6} />);
  screen.getByRole("radio", { name: "Ok" }).focus();
  await userEvent.keyboard("{ArrowRight}");
  expect(screen.getByRole("radio", { name: "Great" })).toHaveAttribute("aria-checked", "true");
  await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
  expect(screen.getByRole("radio", { name: "Bad" })).toHaveAttribute("aria-checked", "true");
});

test("space on the selected option clears it", async () => {
  render(<Wrapper initial={3} />);
  screen.getByRole("radio", { name: "Bad" }).focus();
  await userEvent.keyboard(" ");
  expect(screen.getByRole("radio", { name: "Bad" })).toHaveAttribute("aria-checked", "false");
});

test("empty group is tabbable via first option", () => {
  render(<Wrapper />);
  expect(screen.getByRole("radio", { name: "Bad" })).toHaveAttribute("tabindex", "0");
  expect(screen.getByRole("radio", { name: "Ok" })).toHaveAttribute("tabindex", "-1");
});
