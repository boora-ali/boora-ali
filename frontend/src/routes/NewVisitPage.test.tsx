import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, expect, vi } from "vitest";
import { toast } from "sonner";
import NewVisitPage from "./NewVisitPage";
import { visitsService } from "../services/visits.service";
import { visitItemsService } from "../services/visit-items.service";
import { quickEntryService } from "../services/quick-entry.service";
import { placesService } from "../services/places.service";

vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock("../services/visits.service");
vi.mock("../services/visit-items.service");
vi.mock("../services/quick-entry.service");
vi.mock("../services/places.service");

const navigateSpy = vi.fn();
vi.mock("react-router", async () => {
  const actual = await vi.importActual<typeof import("react-router")>("react-router");
  return { ...actual, useNavigate: () => navigateSpy };
});

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValue({ public_id: "place-1", name: "Casa monsenhor" });
  (quickEntryService.create as ReturnType<typeof vi.fn>).mockResolvedValue({
    place_public_id: "place-1",
    visit_public_id: "visit-1",
    item_public_ids: ["item-a", "item-b"],
  });
});

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/places/place-1/visits/new"]}>
      <Routes><Route path="/places/:id/visits/new" element={<NewVisitPage />} /></Routes>
    </MemoryRouter>,
  );
}

async function fillTwoItems() {
  fireEvent.change(screen.getByRole("textbox", { name: "Item 1" }), { target: { value: "Pastel" } });
  fireEvent.click(screen.getByRole("button", { name: "+ another item" }));
  fireEvent.change(await screen.findByRole("textbox", { name: "Item 2" }), { target: { value: "Caldo de cana" } });
}

test("titles the page with the place name", async () => {
  renderPage();

  expect(await screen.findByRole("heading", { name: "New visit to Casa monsenhor" })).toBeInTheDocument();
});

test("saves atomically through quick-entry with both items", async () => {
  renderPage();
  await fillTwoItems();

  fireEvent.click(screen.getByRole("button", { name: /save visit/i }));

  await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith("/places/place-1", { replace: true }));
  expect(quickEntryService.create).toHaveBeenCalledTimes(1);
  const payload = (quickEntryService.create as ReturnType<typeof vi.fn>).mock.calls[0][0];
  expect(payload.place).toEqual({ public_id: "place-1" });
  expect(payload.would_return).toBeNull();
  expect(payload.items.map((i: { name: string }) => i.name)).toEqual(["Pastel", "Caldo de cana"]);
  expect(visitsService.create).not.toHaveBeenCalled();
  expect(visitItemsService.create).not.toHaveBeenCalled();
  expect(visitsService.update).not.toHaveBeenCalled();
});

test("keeps the data and offers a retry when an item photo fails", async () => {
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x");
  (visitItemsService.update as ReturnType<typeof vi.fn>)
    .mockRejectedValueOnce(new Error("upload"))
    .mockResolvedValueOnce({});
  renderPage();
  await fillTwoItems();

  fireEvent.click(screen.getAllByRole("button", { name: "Details" })[1]);
  const file = new File(["img"], "caldo.jpg", { type: "image/jpeg" });
  fireEvent.change(screen.getByTestId("item-photo-input-1"), { target: { files: [file] } });

  fireEvent.click(screen.getByRole("button", { name: /save visit/i }));

  await waitFor(() => expect(visitItemsService.update).toHaveBeenCalledWith("item-b", { photo: file }));
  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith(
      "Photo not sent",
      expect.objectContaining({ action: expect.objectContaining({ label: "Try again" }) }),
    ),
  );
  expect(navigateSpy).toHaveBeenCalledWith("/places/place-1", { replace: true });

  const { action } = (toast.error as ReturnType<typeof vi.fn>).mock.calls[0][1];
  action.onClick();
  await waitFor(() => expect(visitItemsService.update).toHaveBeenCalledTimes(2));
});
