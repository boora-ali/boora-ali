import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, expect, vi } from "vitest";
import { toast } from "sonner";
import EditVisitPage from "./EditVisitPage";
import { visitsService } from "../services/visits.service";
import { visitItemsService } from "../services/visit-items.service";

vi.mock("../services/visits.service");
vi.mock("../services/visit-items.service");
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));
vi.mock("../components/visits/VisitForm", () => ({
  VisitForm: ({ initialItems, onSubmit, onRemoveSavedItem }: {
    initialItems: Record<string, unknown>[];
    onSubmit: (visit: Record<string, unknown>, items: Record<string, unknown>[]) => Promise<void>;
    onRemoveSavedItem?: (item: Record<string, unknown>, restoreRow: () => void) => Promise<void>;
  }) => (
    <div data-testid="visit-form" data-items={initialItems.length}>
      <button type="button" onClick={() => void onRemoveSavedItem?.(initialItems[0], restoreRowSpy)?.catch(() => restoreRowSpy())}>
        remove-first
      </button>
      <button type="button" onClick={() => void onSubmit({ overall_rating: 8 }, [
        { name: "Guarana", type: "drink", rating: 8, price: "12", would_order_again: true },
      ])}>
        save-visit
      </button>
      <button type="button" onClick={() => void onSubmit({ overall_rating: 8 }, [
        { public_id: "gone-item", name: "Sumiu", price: null },
        { public_id: "item-1", name: "Espresso", price: "5" },
      ]).then(() => submitResult("ok"), () => submitResult("error"))}>
        save-with-gone-item
      </button>
    </div>
  ),
}));

const navigateSpy = vi.fn();
const { restoreRowSpy, submitResult } = vi.hoisted(() => ({ restoreRowSpy: vi.fn(), submitResult: vi.fn() }));

vi.mock("react-router", async () => {
  const actual = await vi.importActual<typeof import("react-router")>("react-router");
  return { ...actual, useNavigate: () => navigateSpy };
});

beforeEach(() => {
  vi.clearAllMocks();
});

test("shows loading state while visit is fetching", () => {
  (visitsService.get as ReturnType<typeof vi.fn>).mockReturnValue(new Promise(() => {}));
  render(
    <MemoryRouter initialEntries={["/visits/visit-1/edit"]}>
      <Routes>
        <Route path="/visits/:id/edit" element={<EditVisitPage />} />
      </Routes>
    </MemoryRouter>
  );
  expect(screen.queryByRole("heading", { name: /edit visit/i })).not.toBeInTheDocument();
});

test("shows error message when visit fails to load", async () => {
  (visitsService.get as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("Server error"));
  render(
    <MemoryRouter initialEntries={["/visits/visit-1/edit"]}>
      <Routes>
        <Route path="/visits/:id/edit" element={<EditVisitPage />} />
      </Routes>
    </MemoryRouter>
  );
  await waitFor(() =>
    expect(screen.getByText(/could not load the visit/i)).toBeInTheDocument()
  );
});

test("loads visit detail when edit state is missing", async () => {
  (visitsService.get as ReturnType<typeof vi.fn>).mockResolvedValue({
    public_id: "visit-1",
    place: 1,
    visited_at: "2026-05-01T12:00:00Z",
    environment_rating: 8,
    service_rating: 9,
    overall_rating: 9,
    would_return: true,
    items: [
      {
        public_id: "item-1",
        visit: 1,
        name: "Espresso",
        type: "coffee",
        rating: 9,
        price: "5.00",
        would_order_again: true,
        created_at: "",
        updated_at: "",
      },
    ],
    created_at: "",
    updated_at: "",
  });

  render(
    <MemoryRouter initialEntries={["/visits/visit-1/edit"]}>
      <Routes>
        <Route path="/visits/:id/edit" element={<EditVisitPage />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => expect(visitsService.get).toHaveBeenCalledWith("visit-1"));
  await waitFor(() => expect(screen.getByTestId("visit-form")).toHaveAttribute("data-items", "1"));
});

test("saves visit items only when the visit is saved", async () => {
  (visitsService.get as ReturnType<typeof vi.fn>).mockResolvedValue({
    public_id: "visit-1",
    place: 1,
    visited_at: "2026-05-01T12:00:00Z",
    environment_rating: 8,
    service_rating: 9,
    overall_rating: 9,
    would_return: true,
    items: [],
    created_at: "",
    updated_at: "",
  });
  (visitItemsService.create as ReturnType<typeof vi.fn>).mockResolvedValue({
    public_id: "item-new",
  });

  render(
    <MemoryRouter initialEntries={["/visits/visit-1/edit"]}>
      <Routes>
        <Route path="/visits/:id/edit" element={<EditVisitPage />} />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => expect(screen.getByTestId("visit-form")).toBeInTheDocument());

  fireEvent.click(screen.getByRole("button", { name: "save-visit" }));

  await waitFor(() => {
    expect(visitsService.update).toHaveBeenCalledWith("visit-1", { overall_rating: 8 });
    expect(visitItemsService.create).toHaveBeenCalledWith("visit-1", {
      name: "Guarana",
      type: "drink",
      rating: 8,
      price: "12",
      would_order_again: true,
    });
  });
});

test("returns to the originating place after saving", async () => {
  const visit = {
    public_id: "visit-1",
    place: 1,
    visited_at: "2026-05-01T12:00:00Z",
    environment_rating: 8,
    service_rating: 9,
    overall_rating: 9,
    would_return: true,
    items: [],
    created_at: "",
    updated_at: "",
  };
  (visitsService.update as ReturnType<typeof vi.fn>).mockResolvedValueOnce(undefined);

  render(
    <MemoryRouter initialEntries={[{ pathname: "/visits/visit-1/edit", state: { visit, placePublicId: "place-1" } }]}>
      <Routes>
        <Route path="/visits/:id/edit" element={<EditVisitPage />} />
      </Routes>
    </MemoryRouter>
  );

  await screen.findByTestId("visit-form");
  fireEvent.click(screen.getByRole("button", { name: "save-visit" }));

  await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith("/places/place-1", { replace: true }));
});

test("removing a saved item deletes it right away with an undo toast", async () => {
  const visit = {
    public_id: "visit-1",
    place: 1,
    visited_at: "2026-05-01T12:00:00Z",
    environment_rating: null,
    service_rating: null,
    overall_rating: null,
    would_return: null,
    items: [{ public_id: "item-1", visit: 1, name: "Espresso", type: "coffee", rating: null, price: "5", would_order_again: null, created_at: "", updated_at: "" }],
    created_at: "",
    updated_at: "",
  };
  (visitItemsService.remove as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
  (visitItemsService.restore as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);

  render(
    <MemoryRouter initialEntries={[{ pathname: "/visits/visit-1/edit", state: { visit, placePublicId: "place-1" } }]}>
      <Routes>
        <Route path="/visits/:id/edit" element={<EditVisitPage />} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole("button", { name: "remove-first" }));

  await waitFor(() => expect(visitItemsService.remove).toHaveBeenCalledWith("item-1"));
  await waitFor(() =>
    expect(toast).toHaveBeenCalledWith("Item deleted", expect.objectContaining({ duration: 8000 })),
  );
  const { action } = (toast as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1];
  action.onClick();
  await waitFor(() => expect(visitItemsService.restore).toHaveBeenCalledWith("item-1"));
  await waitFor(() => expect(restoreRowSpy).toHaveBeenCalled());
  expect(visitsService.update).not.toHaveBeenCalled();
});

const notFound = () => Object.assign(new Error("Not found"), { isAxiosError: true, response: { status: 404 } });

const visitWithItem = {
  public_id: "visit-1",
  place: 1,
  visited_at: "2026-05-01T12:00:00Z",
  environment_rating: null,
  service_rating: null,
  overall_rating: null,
  would_return: null,
  items: [{ public_id: "item-1", visit: 1, name: "Espresso", type: "coffee", rating: null, price: "5", would_order_again: null, created_at: "", updated_at: "" }],
  created_at: "",
  updated_at: "",
};

test("saving a draft with an item deleted meanwhile treats the 404 as already gone", async () => {
  (visitsService.update as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
  (visitItemsService.update as ReturnType<typeof vi.fn>).mockImplementation((itemId: string) =>
    itemId === "gone-item" ? Promise.reject(notFound()) : Promise.resolve({}),
  );

  render(
    <MemoryRouter initialEntries={[{ pathname: "/visits/visit-1/edit", state: { visit: visitWithItem, placePublicId: "place-1" } }]}>
      <Routes>
        <Route path="/visits/:id/edit" element={<EditVisitPage />} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole("button", { name: "save-with-gone-item" }));

  await waitFor(() => expect(submitResult).toHaveBeenCalledWith("ok"));
  expect(visitItemsService.update).toHaveBeenCalledWith("item-1", { name: "Espresso", price: "5" });
  expect(navigateSpy).toHaveBeenCalledWith("/places/place-1", { replace: true });
});

test("other item update errors still fail the save", async () => {
  (visitsService.update as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
  (visitItemsService.update as ReturnType<typeof vi.fn>).mockRejectedValue(
    Object.assign(new Error("boom"), { isAxiosError: true, response: { status: 500 } }),
  );

  render(
    <MemoryRouter initialEntries={[{ pathname: "/visits/visit-1/edit", state: { visit: visitWithItem, placePublicId: "place-1" } }]}>
      <Routes>
        <Route path="/visits/:id/edit" element={<EditVisitPage />} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole("button", { name: "save-with-gone-item" }));

  await waitFor(() => expect(submitResult).toHaveBeenCalledWith("error"));
  expect(navigateSpy).not.toHaveBeenCalled();
});

test("removing an item already deleted elsewhere resolves without reinserting the row", async () => {
  (visitItemsService.remove as ReturnType<typeof vi.fn>).mockRejectedValue(notFound());

  render(
    <MemoryRouter initialEntries={[{ pathname: "/visits/visit-1/edit", state: { visit: visitWithItem, placePublicId: "place-1" } }]}>
      <Routes>
        <Route path="/visits/:id/edit" element={<EditVisitPage />} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole("button", { name: "remove-first" }));

  await waitFor(() => expect(visitItemsService.remove).toHaveBeenCalledWith("item-1"));
  await new Promise((r) => setTimeout(r, 0));
  expect(restoreRowSpy).not.toHaveBeenCalled();
  expect(toast).not.toHaveBeenCalled();
});
