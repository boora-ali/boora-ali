import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, vi } from "vitest";
import EditPlacePage from "./EditPlacePage";
import { placesService } from "../services/places.service";
import { notifyPlacesChanged } from "../utils/places-state";

vi.mock("../services/places.service");

const navigateSpy = vi.fn();

vi.mock("react-router", async () => {
  const actual = await vi.importActual<typeof import("react-router")>("react-router");
  return {
    ...actual,
    useNavigate: () => navigateSpy,
  };
});

vi.mock("../components/places/PlaceForm", () => ({
  PlaceForm: ({
    onSubmit,
    onResolveMapsUrl,
    draftKey,
  }: {
    onSubmit: (data: Record<string, unknown>) => Promise<void>;
    onResolveMapsUrl?: (data: Record<string, unknown>) => Promise<void>;
    draftKey?: string;
  }) => (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void onSubmit({});
      }}
    >
      <button type="submit">Save</button>
      <span data-testid="draft-key">{draftKey}</span>
      {onResolveMapsUrl && (
        <button
          type="button"
          onClick={() => {
            void onResolveMapsUrl({ maps_url: "https://maps.app.goo.gl/QevQZS" });
          }}
        >
          Resolve Maps
        </button>
      )}
    </form>
  ),
}));

vi.mock("../utils/places-state", () => ({
  notifyPlacesChanged: vi.fn(),
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

const basePlace = {
  public_id: "place-1",
  name: "Casa monsenhor",
  category: "cafe e restaurante",
  address: "Rua 10 de Julho, 567 - Centro, Manaus - AM, 69010-060",
  status: "favorite",
  notes: "",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  visits: [],
  consumables_count: 0,
  average_consumable_rating: null,
  total_consumed_amount: null,
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/places/place-1/edit"]}>
      <Routes>
        <Route path="/places/:id/edit" element={<EditPlacePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

test("shows loading state while place is fetching", () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockReturnValue(new Promise(() => {}));
  renderPage();
  expect(screen.queryByRole("heading", { name: /edit place/i })).not.toBeInTheDocument();
});

test("does not keep the user waiting: no 'stay on this screen', no auto-redirect", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValue({
    ...basePlace,
    coords_status: "pending",
    latitude: null,
    longitude: null,
  });

  renderPage();

  await screen.findByRole("heading", { name: /edit place/i });
  expect(screen.queryByText(/stay on this screen|fique nesta tela/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/taken to the place automatically/i)).not.toBeInTheDocument();
  await vi.advanceTimersByTimeAsync(3000);
  expect(placesService.get).toHaveBeenCalledTimes(1);
  expect(navigateSpy).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Resolve Maps" })).not.toBeInTheDocument();
});

test("saving goes to the place even while the link is still being read", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValue({ ...basePlace, coords_status: "resolved" });
  (placesService.update as ReturnType<typeof vi.fn>).mockResolvedValue({
    ...basePlace,
    coords_status: "pending",
    latitude: null,
    longitude: null,
  });

  renderPage();

  await screen.findByRole("heading", { name: /edit place/i });
  fireEvent.submit(screen.getByRole("button", { name: "Save" }).closest("form")!);

  await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith("/places/place-1"));
  expect(notifyPlacesChanged).toHaveBeenCalled();
});

test("uses a per-place draft key", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValue({ ...basePlace, coords_status: "resolved" });
  renderPage();
  expect(await screen.findByTestId("draft-key")).toHaveTextContent("place:edit:place-1");
});
