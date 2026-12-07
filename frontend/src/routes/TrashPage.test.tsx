import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, vi } from "vitest";
import TrashPage from "./TrashPage";
import { placesService } from "../services/places.service";

vi.mock("../services/places.service");

function renderPage() {
  return render(
    <MemoryRouter>
      <TrashPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

test("shows an error state when trash loading fails", async () => {
  (placesService.trash as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
    new Error("Service unavailable"),
  );

  renderPage();

  await waitFor(() => expect(screen.getByText(/could not load the trash/i)).toBeInTheDocument());
});

test("renders trashed places when the API succeeds", async () => {
  (placesService.trash as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
    count: 1,
    next: null,
    previous: null,
    results: [
      {
        id: 1,
        public_id: "trash-1",
        name: "Café Central",
        category: "cafe",
        deleted_at: "2026-05-24T12:00:00Z",
      },
    ],
  });

  renderPage();

  await waitFor(() => expect(screen.getByText("Café Central")).toBeInTheDocument());
});

test("states the retention period and shows when each place will be removed", async () => {
  (placesService.trash as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
    count: 1,
    next: null,
    previous: null,
    results: [
      {
        public_id: "trash-2",
        name: "Praça",
        category: "park",
        status: "visited",
        deleted_at: "2026-01-01T12:00:00Z",
        created_at: "",
        updated_at: "",
      },
    ],
  });

  renderPage();

  expect(await screen.findByText("Praça")).toBeInTheDocument();
  expect(screen.getByText(/stay here for 30 days/i)).toBeInTheDocument();
  expect(screen.getByText(/removed on jan 31, 2026/i)).toBeInTheDocument();
  // one visible action per row; permanent delete sits behind the overflow menu
  expect(screen.getByRole("button", { name: "Restore" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /delete permanently/i })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /more actions for praça/i })).toBeInTheDocument();
});

test("permanent delete asks first with Cancel focused", async () => {
  const { fireEvent, within } = await import("@testing-library/react");
  (placesService.trash as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
    count: 1,
    next: null,
    previous: null,
    results: [
      { public_id: "trash-3", name: "Museu", category: "museum", status: "visited", deleted_at: "2026-01-01T12:00:00Z", created_at: "", updated_at: "" },
    ],
  });

  renderPage();
  await screen.findByText("Museu");
  const trigger = screen.getByRole("button", { name: /more actions for museu/i });
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
  fireEvent.click(await screen.findByRole("menuitem", { name: /delete permanently/i }));

  const dialog = await screen.findByRole("dialog");
  await waitFor(() => expect(within(dialog).getByRole("button", { name: /cancel/i })).toHaveFocus());
  expect(within(dialog).getByText(/museu/i)).toBeInTheDocument();
  expect(placesService.permanentDelete).not.toHaveBeenCalled();
});
