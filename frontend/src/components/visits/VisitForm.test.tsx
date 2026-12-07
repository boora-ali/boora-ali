import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, vi } from "vitest";
import { toast } from "sonner";
import { VisitForm } from "./VisitForm";

vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

const savedItem = {
  public_id: "item-1",
  name: "Espresso",
  type: "coffee" as const,
  rating: 9,
  price: "5.00",
  would_order_again: true,
};

function submit() {
  fireEvent.click(screen.getByRole("button", { name: /save visit/i }));
}

test("nothing is pre-selected and an empty submit sends nulls", async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<VisitForm onSubmit={onSubmit} />);

  screen.getAllByRole("radio").forEach((radio) => expect(radio).toHaveAttribute("aria-checked", "false"));

  submit();

  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        would_return: null,
        overall_rating: null,
        environment_rating: null,
        service_rating: null,
      }),
      [],
    ),
  );
});

test("shows the title with the place name", () => {
  render(<VisitForm placeName="Casa monsenhor" onSubmit={vi.fn()} />);

  expect(screen.getByRole("heading", { name: "New visit to Casa monsenhor" })).toBeInTheDocument();
});

test("asks what you had first and keeps the rest under more details", () => {
  render(<VisitForm onSubmit={vi.fn()} />);

  expect(screen.getByText("What did you have?")).toBeInTheDocument();
  expect(screen.getByRole("radiogroup", { name: "Would you return?" })).toBeInTheDocument();
  expect(screen.getByRole("radiogroup", { name: "Overall rating" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /^today, \d{2}:\d{2} · change$/i })).toBeInTheDocument();
  expect(screen.queryByRole("radiogroup", { name: "Environment" })).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Notes")).not.toBeInTheDocument();
});

test("adds two items inline without a modal", async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<VisitForm onSubmit={onSubmit} />);

  fireEvent.change(screen.getByRole("textbox", { name: "Item 1" }), { target: { value: "Pastel" } });
  fireEvent.click(screen.getByRole("button", { name: "+ another item" }));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  const second = screen.getByRole("textbox", { name: "Item 2" });
  await waitFor(() => expect(second).toHaveFocus());
  fireEvent.change(second, { target: { value: "Caldo de cana" } });
  fireEvent.change(screen.getByLabelText("Price of item 2"), { target: { value: "8" } });

  submit();

  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  const items = onSubmit.mock.calls[0][1];
  expect(items).toHaveLength(2);
  expect(items[0]).toMatchObject({ name: "Pastel", price: null, rating: null, would_order_again: null });
  expect(items[1]).toMatchObject({ name: "Caldo de cana", price: "8" });
  expect(items[0]).not.toHaveProperty("key");
});

test("blocks submit when a row has data but no name", async () => {
  const onSubmit = vi.fn();
  render(<VisitForm onSubmit={onSubmit} />);

  fireEvent.change(screen.getByLabelText("Price of item 1"), { target: { value: "8" } });
  submit();

  expect(await screen.findByText("Enter the item name")).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
});

test("general notes have an accessible label under more details", async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<VisitForm onSubmit={onSubmit} />);

  fireEvent.click(screen.getByRole("button", { name: "More details" }));
  fireEvent.change(screen.getByLabelText("Notes"), { target: { value: `<img src=x onerror=alert(1)>` } });
  expect(screen.getByRole("radiogroup", { name: "Environment" })).toBeInTheDocument();
  expect(screen.getByRole("radiogroup", { name: "Service" })).toBeInTheDocument();
  submit();

  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ general_notes: `<img src=x onerror=alert(1)>` }),
      [],
    ),
  );
});

test("removing an unsaved row offers inline undo", () => {
  render(<VisitForm onSubmit={vi.fn()} />);

  fireEvent.change(screen.getByRole("textbox", { name: "Item 1" }), { target: { value: "Pastel" } });
  fireEvent.click(screen.getByRole("button", { name: "Remove item 1" }));

  expect(screen.queryByDisplayValue("Pastel")).not.toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  const status = screen.getByText("Item removed").closest("div")!;
  fireEvent.click(within(status).getByRole("button", { name: "Undo" }));

  expect(screen.getByDisplayValue("Pastel")).toBeInTheDocument();
});

test("removing a saved row delegates to onRemoveSavedItem and restores on request", async () => {
  let restoreRow: () => void = () => {};
  const onRemoveSavedItem = vi.fn((_item: unknown, restore: () => void) => {
    restoreRow = restore;
    return Promise.resolve();
  });
  render(<VisitForm initialItems={[savedItem]} onSubmit={vi.fn()} onRemoveSavedItem={onRemoveSavedItem} />);

  expect(screen.getByDisplayValue("Espresso")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Remove item 1" }));

  expect(onRemoveSavedItem).toHaveBeenCalledWith(expect.objectContaining({ public_id: "item-1" }), expect.any(Function));
  await waitFor(() => expect(screen.queryByDisplayValue("Espresso")).not.toBeInTheDocument());
  expect(screen.queryByText("Item removed")).not.toBeInTheDocument();

  restoreRow();
  expect(await screen.findByDisplayValue("Espresso")).toBeInTheDocument();
});

test("shows root error message when onSubmit rejects", async () => {
  const onSubmit = vi.fn().mockRejectedValueOnce(new Error("Server error"));
  render(<VisitForm onSubmit={onSubmit} />);

  submit();

  expect(
    await screen.findByText("We could not save the visit. Your data is still in the form."),
  ).toBeInTheDocument();
  expect(toast.error).not.toHaveBeenCalled();
});

test("visit photo upload sets preview via URL.createObjectURL", async () => {
  const file = new File(["img"], "visit.jpg", { type: "image/jpeg" });
  const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:preview");

  render(<VisitForm onSubmit={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "More details" }));

  const fileInput = screen.getByTestId("visit-photo-input") as HTMLInputElement;
  fireEvent.change(fileInput, { target: { files: [file] } });

  await waitFor(() => expect(createObjectURL).toHaveBeenCalledWith(file));
  createObjectURL.mockRestore();
});

test("offers a stored draft instead of applying it", async () => {
  localStorage.setItem(
    "draft:visit:new:p1",
    JSON.stringify({ v: 1, savedAt: new Date().toISOString(), values: { general_notes: "rascunho", would_return: true, items: [] } }),
  );
  render(<VisitForm draftKey="visit:new:p1" onSubmit={vi.fn()} />);

  expect(screen.getByRole("radio", { name: "Yes" })).toHaveAttribute("aria-checked", "false");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));

  await waitFor(() => expect(screen.getAllByRole("radio", { name: "Yes" })[0]).toHaveAttribute("aria-checked", "true"));
});
