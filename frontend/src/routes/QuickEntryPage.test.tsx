import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, expect, vi } from "vitest";
import { toast } from "sonner";
import QuickEntryPage from "./QuickEntryPage";
import { quickEntryService } from "../services/quick-entry.service";
import { placesService } from "../services/places.service";

vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock("../services/quick-entry.service");
vi.mock("../services/places.service");

const navigateSpy = vi.fn();
vi.mock("react-router", async () => {
  const actual = await vi.importActual<typeof import("react-router")>("react-router");
  return { ...actual, useNavigate: () => navigateSpy };
});

const casaMonsenhor = { public_id: "place-1", name: "Casa monsenhor", address: "Rua A, 1" };

beforeEach(() => {
  vi.clearAllMocks();
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("draft:") || key.startsWith("disclosure:")) localStorage.removeItem(key);
  }
  (placesService.list as ReturnType<typeof vi.fn>).mockResolvedValue({
    count: 1,
    next: null,
    previous: null,
    results: [casaMonsenhor],
  });
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValue(casaMonsenhor);
  (quickEntryService.create as ReturnType<typeof vi.fn>).mockResolvedValue({
    place_public_id: "new-place",
    visit_public_id: "visit-1",
    item_public_ids: ["item-1"],
  });
});

function renderPage(url = "/anotar") {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes><Route path="/anotar" element={<QuickEntryPage />} /></Routes>
    </MemoryRouter>,
  );
}

const picker = () => screen.getByRole("combobox", { name: "Where are you?" });

test("typing lists diary places and offers to create the typed name last", async () => {
  renderPage();

  fireEvent.change(picker(), { target: { value: "Casa" } });

  const listbox = await screen.findByRole("listbox");
  await within(listbox).findByRole("option", { name: /Casa monsenhor/ });
  expect(placesService.list).toHaveBeenCalledWith({ search: "Casa" });
  const options = within(listbox).getAllByRole("option");
  expect(options[options.length - 1]).toHaveTextContent('Create "Casa"');
  expect(picker()).toHaveAttribute("aria-expanded", "true");
});

test("creating a new place + one item saves atomically, then goes to the place", async () => {
  localStorage.setItem("draft:other", "keep");
  renderPage();

  fireEvent.change(picker(), { target: { value: "Casa" } });
  fireEvent.click(await screen.findByRole("option", { name: 'Create "Casa"' }));
  expect(picker()).toHaveValue("Casa");
  fireEvent.change(screen.getByRole("textbox", { name: "Item 1" }), { target: { value: "Coxinha" } });

  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith("/places/new-place", { replace: true }));
  expect(quickEntryService.create).toHaveBeenCalledTimes(1);
  const payload = (quickEntryService.create as ReturnType<typeof vi.fn>).mock.calls[0][0];
  expect(payload.place).toEqual({ name: "Casa" });
  expect(payload.would_return).toBeNull();
  expect(payload.overall_rating).toBeNull();
  expect(payload.items).toEqual([
    { name: "Coxinha", price: null, type: "other", rating: null, notes: "", would_order_again: null },
  ]);
  expect(toast.success).toHaveBeenCalledWith("Visit saved");
  expect(localStorage.getItem("draft:anotar")).toBeNull();
});

test("keyboard: arrow down + enter picks an existing place", async () => {
  renderPage();

  fireEvent.change(picker(), { target: { value: "Casa" } });
  await screen.findByRole("option", { name: /Casa monsenhor/ });
  fireEvent.keyDown(picker(), { key: "ArrowDown" });
  expect(picker()).toHaveAttribute("aria-activedescendant", screen.getAllByRole("option")[0].id);
  fireEvent.keyDown(picker(), { key: "Enter" });

  expect(picker()).toHaveValue("Casa monsenhor");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(quickEntryService.create).toHaveBeenCalled());
  const payload = (quickEntryService.create as ReturnType<typeof vi.fn>).mock.calls[0][0];
  expect(payload.place).toEqual({ public_id: "place-1" });
  expect(payload.items).toEqual([]);
});

test("?place=<id> preselects the place loaded from the diary", async () => {
  renderPage("/anotar?place=place-1");

  await waitFor(() => expect(picker()).toHaveValue("Casa monsenhor"));
  expect(placesService.get).toHaveBeenCalledWith("place-1");

  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(quickEntryService.create).toHaveBeenCalled());
  expect((quickEntryService.create as ReturnType<typeof vi.fn>).mock.calls[0][0].place).toEqual({ public_id: "place-1" });
});

test("does not save without a place", async () => {
  renderPage();

  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Tell us where you are.")).toBeInTheDocument();
  expect(quickEntryService.create).not.toHaveBeenCalled();
});

test("a draft pointing to a place that is gone clears the picker with a notice", async () => {
  localStorage.setItem(
    "draft:anotar",
    JSON.stringify({
      v: 1,
      savedAt: new Date().toISOString(),
      values: {
        place: { public_id: "gone", name: "Old place" },
        would_return: true,
        overall_rating: null,
        items: [{ key: "row-x", name: "Pastel", price: "", type: "other", rating: null, notes: "", would_order_again: null }],
      },
    }),
  );
  (placesService.get as ReturnType<typeof vi.fn>).mockRejectedValue({ isNotFound: true });
  renderPage();

  fireEvent.click(await screen.findByRole("button", { name: "Continue" }));

  expect(await screen.findByText("That place is no longer in your diary. Pick another one.")).toBeInTheDocument();
  expect(placesService.get).toHaveBeenCalledWith("gone");
  expect(picker()).toHaveValue("");
  expect(screen.getByRole("textbox", { name: "Item 1" })).toHaveValue("Pastel");
});

test("only the Save button is coral-filled", async () => {
  const { container } = renderPage();

  fireEvent.click(screen.getByRole("radio", { name: "Yes" }));

  const filled = container.querySelectorAll(".bg-primary");
  expect(filled).toHaveLength(1);
  expect(filled[0]).toBe(screen.getByRole("button", { name: "Save" }));
});
