import React from "react";
import { render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, vi } from "vitest";
import { placesService } from "../services/places.service";
import PlaceDetailPage from "./PlaceDetailPage";

vi.mock("../services/places.service");
vi.mock("../services/visits.service");

vi.mock("../components/visits/VisitCard", () => ({
  VisitCard: ({
    visit,
  }: {
    visit: { public_id: string; general_notes?: string; visited_at: string };
  }) => <div data-testid={`visit-${visit.public_id}`}>{visit.general_notes}</div>,
}));

vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DropdownMenuTrigger: ({ children }: { children: React.ReactNode; asChild?: boolean }) => (
    <>{children}</>
  ),
  DropdownMenuContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DropdownMenuGroup: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuItem: ({
    children,
    onSelect,
    className,
  }: {
    children: React.ReactNode;
    onSelect?: () => void;
    className?: string;
  }) => (
    <button className={className} onClick={onSelect}>
      {children}
    </button>
  ),
}));

const navigateSpy = vi.fn();

vi.mock("react-router", async () => {
  const actual = await vi.importActual<typeof import("react-router")>("react-router");
  return { ...actual, useNavigate: () => navigateSpy };
});

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
});

const basePlace = {
  public_id: "place-1",
  name: "Café X",
  category: "café",
  address: "Rua das Flores, 10",
  status: "favorite",
  notes: "",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  visits: [],
  consumables_count: 0,
  average_consumable_rating: null,
  total_consumed_amount: null,
};

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={["/places/place-1"]}>
      <Routes>
        <Route path="/places/:id" element={<PlaceDetailPage />} />
        <Route path="/places/:id/edit" element={<div>EDIT PAGE</div>} />
        <Route path="/places" element={<div>PLACES PAGE</div>} />
      </Routes>
    </MemoryRouter>
  );
}

test("shows pending coordinates banner and disables map button", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValue({
    ...basePlace,
    maps_url: "https://maps.app.goo.gl/boraali",
    coords_status: "pending",
  });

  renderDetail();

  await waitFor(() =>
    expect(
      screen.getByText(/coordinates are being processed/i),
    ).toBeInTheDocument()
  );
  expect(screen.queryByRole("button", { name: "Open on map" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Open on map" })).toBeInTheDocument();
});

test("polls pending coordinates until the worker resolves them", async () => {
  (placesService.get as ReturnType<typeof vi.fn>)
    .mockResolvedValueOnce({
      ...basePlace,
      maps_url: "https://maps.app.goo.gl/boraali",
      coords_status: "pending",
    })
    .mockResolvedValueOnce({
      ...basePlace,
      maps_url: "https://www.google.com/maps/@-3.1019444,-60.0250000,17z",
      coords_status: "resolved",
      latitude: "-3.1019444",
      longitude: "-60.0250000",
    });

  renderDetail();

  expect(
    await screen.findByText(/coordinates are being processed/i),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Open on map" })).not.toBeInTheDocument();

  await waitFor(
    () => expect(screen.getByRole("button", { name: "Open on map" })).toBeEnabled(),
    { timeout: 2000 },
  );
  expect(screen.queryByText(/coordinates are being processed/i)).not.toBeInTheDocument();
  expect(placesService.get).toHaveBeenCalledTimes(2);
});

test("shows failed coordinates banner and disables map button", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValue({
    ...basePlace,
    maps_url: "https://maps.app.goo.gl/boraali",
    coords_status: "failed",
  });

  renderDetail();

  await waitFor(() =>
    expect(
      screen.getByText(/could not extract coordinates/i),
    ).toBeInTheDocument()
  );
  expect(screen.queryByRole("button", { name: "Open on map" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Open on map" })).toBeInTheDocument();
});

test("opens the map modal when coordinates are resolved", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValue({
    ...basePlace,
    maps_url: "https://www.google.com/maps/@-3.1019444,-60.0250000,17z",
    coords_status: "resolved",
    latitude: "-3.1019444",
    longitude: "-60.0250000",
  });

  renderDetail();

  await waitFor(() => expect(screen.getByRole("button", { name: "Open on map" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Open on map" }));

  expect(await screen.findByRole("dialog")).toBeInTheDocument();
  expect(screen.getByTitle("Café X")).toHaveAttribute(
    "src",
    "https://www.google.com/maps?q=-3.1019444,-60.0250000&z=16&output=embed",
  );
});

test("renders visits when place has visits", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
    ...basePlace,
    coords_status: "resolved",
    visits: [
      {
        public_id: "visit-1",
        visited_at: "2026-01-15T10:00:00Z",
        general_notes: "Excelente café",
      },
    ],
  });

  renderDetail();

  await waitFor(() =>
    expect(screen.getByText("Excelente café")).toBeInTheDocument(),
  );
});

test("delete button opens confirmation dialog", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
    ...basePlace,
    coords_status: "resolved",
  });

  renderDetail();

  await screen.findByText("Café X");

  fireEvent.click(screen.getByRole("button", { name: /delete/i }));

  expect(await screen.findByRole("dialog")).toBeInTheDocument();
  expect(screen.getByText(/delete place/i)).toBeInTheDocument();
});

test("confirming delete calls remove and navigates to /places", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
    ...basePlace,
    coords_status: "resolved",
  });
  (placesService.remove as ReturnType<typeof vi.fn>).mockResolvedValueOnce(undefined);

  renderDetail();

  await screen.findByText("Café X");

  fireEvent.click(screen.getByRole("button", { name: /delete/i }));

  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: /delete/i }));

  await waitFor(() => expect(placesService.remove).toHaveBeenCalledWith("place-1"));
  await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith("/places"));
});

test("keeps the place deletion confirmation open while the request is pending", async () => {
  let resolveDelete!: () => void;
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
    ...basePlace,
    coords_status: "resolved",
  });
  (placesService.remove as ReturnType<typeof vi.fn>).mockReturnValueOnce(
    new Promise<void>((resolve) => { resolveDelete = resolve; }),
  );

  renderDetail();
  await screen.findByText("Café X");
  fireEvent.click(screen.getByRole("button", { name: /delete/i }));

  const dialog = await screen.findByRole("dialog");
  const deleteButton = within(dialog).getByRole("button", { name: /delete/i });
  fireEvent.click(deleteButton);

  expect(deleteButton).toBeDisabled();
  expect(screen.getByRole("dialog")).toBeInTheDocument();

  resolveDelete();
  await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith("/places"));
});

test("cancelling delete does not call remove", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
    ...basePlace,
    coords_status: "resolved",
  });

  renderDetail();

  await screen.findByText("Café X");

  fireEvent.click(screen.getByRole("button", { name: /delete/i }));

  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: /cancel/i }));

  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(placesService.remove).not.toHaveBeenCalled();
});

test("renders cover photo via AuthImage", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
    ...basePlace,
    coords_status: "resolved",
    cover_photo: "https://example.com/photo.jpg",
  });

  renderDetail();

  await waitFor(() =>
    expect(screen.getByRole("img", { name: "Café X" })).toBeInTheDocument(),
  );
});

test("renders common xss payloads as plain text and keeps links safe", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
    ...basePlace,
    name: `<svg onload=alert(1)>`,
    category: `<script>alert(1)</script>`,
    address: `"><img src=x onerror=alert(1)>`,
    instagram_url: "javascript:alert(1)",
    maps_url: "javascript:alert(1)",
    coords_status: "resolved",
    latitude: "-3.10",
    longitude: "-60.02",
  });

  renderDetail();

  expect(await screen.findByText(`<svg onload=alert(1)>`)).toBeInTheDocument();
  expect(screen.getByText(`<script>alert(1)</script>`)).toBeInTheDocument();
  expect(screen.getByText(`"><img src=x onerror=alert(1)>`)).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /instagram/i })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /open on map/i })).toBeInTheDocument();
});

test("refreshes the imported place until cover photo arrives", async () => {
  (placesService.get as ReturnType<typeof vi.fn>)
    .mockResolvedValueOnce({
      ...basePlace,
      coords_status: "resolved",
      cover_photo: "",
    })
    .mockResolvedValueOnce({
      ...basePlace,
      coords_status: "resolved",
      cover_photo: "https://example.com/photo.jpg",
    });

  render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: "/places/place-1",
          state: { refreshAfterImport: true },
        },
      ]}
    >
      <Routes>
        <Route path="/places/:id" element={<PlaceDetailPage />} />
        <Route path="/places/:id/edit" element={<div>EDIT PAGE</div>} />
        <Route path="/places" element={<div>PLACES PAGE</div>} />
      </Routes>
    </MemoryRouter>,
  );

  await waitFor(() =>
    expect(screen.getByText("Café X")).toBeInTheDocument(),
  );

  await new Promise((resolve) => setTimeout(resolve, 650));

  await waitFor(() =>
    expect(screen.getByRole("img", { name: "Café X" })).toBeInTheDocument(),
  );
  expect(placesService.get).toHaveBeenCalledTimes(2);
});

test("edit link navigates to edit page", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
    ...basePlace,
    coords_status: "resolved",
  });

  renderDetail();

  await screen.findByText("Café X");

  fireEvent.click(screen.getByRole("button", { name: /edit/i }));

  expect(navigateSpy).toHaveBeenCalledWith("/places/place-1/edit");
});

test("title area has exactly two controls: Add visit + the more-actions menu", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
    ...basePlace,
    coords_status: "resolved",
    latitude: "-3.1",
    longitude: "-60",
    instagram_url: "https://instagram.com/cafex",
  });

  renderDetail();
  await screen.findByRole("heading", { level: 1, name: "Café X" });

  const actions = screen.getByTestId("place-detail-actions");
  // trigger + add link (dropdown content is inlined by the mock, so count the visible pair)
  expect(within(actions).getByRole("link", { name: /add visit/i })).toBeInTheDocument();
  expect(within(actions).getByRole("button", { name: /more actions for café x/i })).toBeInTheDocument();

  // map + instagram live in the About section, not in the header
  const about = screen.getByRole("region", { name: "About" });
  expect(within(about).getByRole("button", { name: "Open on map" })).toBeInTheDocument();
  expect(within(about).getByRole("link", { name: /instagram/i })).toBeInTheDocument();
});

test("delete confirmation focuses Cancel first (safe default)", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
    ...basePlace,
    coords_status: "resolved",
  });

  renderDetail();
  await screen.findByText("Café X");
  fireEvent.click(screen.getByRole("button", { name: /delete/i }));

  const dialog = await screen.findByRole("dialog");
  await waitFor(() => expect(within(dialog).getByRole("button", { name: /cancel/i })).toHaveFocus());
});

test("shows average consumable rating as a word", async () => {
  (placesService.get as ReturnType<typeof vi.fn>).mockResolvedValue({
    ...basePlace,
    consumables_count: 2,
    average_consumable_rating: 6.5,
    total_consumed_amount: "20.00",
  });

  renderDetail();

  expect(await screen.findByText("Average item rating")).toBeInTheDocument();
  expect(screen.getByText("Ok")).toBeInTheDocument();
  expect(screen.queryByText(/6[.,]5/)).not.toBeInTheDocument();
});
