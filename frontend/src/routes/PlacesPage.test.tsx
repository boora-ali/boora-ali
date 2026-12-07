import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, vi } from "vitest";
import { AxiosError } from "axios";
import PlacesPage from "./PlacesPage";
import { placesService } from "../services/places.service";
import { AuthProvider } from "../contexts/AuthContext";
import { PLACES_CHANGED_EVENT } from "../utils/places-state";

vi.mock("../services/places.service");

vi.mock("../hooks/useDebounce", () => ({
  useDebounce: (value: unknown) => value,
}));

const navigateSpy = vi.fn();

vi.mock("react-router", async () => {
  const actual = await vi.importActual<typeof import("react-router")>("react-router");
  return { ...actual, useNavigate: () => navigateSpy };
});

const emptyPage = { count: 0, results: [], next: null, previous: null };

function renderPage() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <PlacesPage />
      </AuthProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  (placesService.listMapPins as ReturnType<typeof vi.fn>).mockResolvedValue([]);
});

test("shows empty state when no places", async () => {
  (placesService.list as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage);
  renderPage();
  await waitFor(() => expect(screen.getByText(/your diary is still empty/i)).toBeInTheDocument());
});

test("empty diary: Anotar is the only coral-filled action, Novo lugar is outline", async () => {
  (placesService.list as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage);
  const { container } = renderPage();
  await waitFor(() => expect(screen.getByText(/your diary is still empty/i)).toBeInTheDocument());

  // Button's default (coral) variant; status filter chips use their own toggle style.
  const filled = container.querySelectorAll('[class~="hover:bg-primary/90"]');
  expect(filled).toHaveLength(1);
  expect(filled[0]).toHaveAttribute("href", "/anotar");
  for (const link of screen.getAllByRole("link", { name: "New place" })) {
    expect(link).toHaveAttribute("href", "/places/new");
    expect(link).not.toHaveClass("bg-primary");
  }
});

test("standard page header: sentence-case title, one primary action, no brand heading", async () => {
  (placesService.list as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage);
  renderPage();

  const title = await screen.findByRole("heading", { level: 1, name: "My diary" });
  expect(title.className).not.toMatch(/uppercase|Impact/);
  expect(screen.queryByRole("heading", { name: "Boora Ali" })).not.toBeInTheDocument();
  // only one primary-filled control in the header (empty-state CTA lives in the body)
  const header = title.closest("header")!;
  expect(header.querySelectorAll(".bg-primary")).toHaveLength(1);
  // no bordered "near you" banner, only a quiet link
  expect(screen.getByRole("link", { name: /see places near you/i })).toHaveAttribute("href", "/descobrir");
  // no duplicate Collections button in the header
  expect(screen.queryByRole("link", { name: /collections/i })).not.toBeInTheDocument();
});

test("status chips share one neutral style; only the active chip is primary", async () => {
  (placesService.list as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage);
  renderPage();

  const group = await screen.findByRole("group", { name: "Filter by status" });
  const chips = Array.from(group.querySelectorAll("button"));
  expect(chips).toHaveLength(5);
  const active = chips.filter((chip) => chip.classList.contains("bg-primary"));
  expect(active).toHaveLength(1);
  expect(active[0]).toHaveAttribute("aria-pressed", "true");
  for (const chip of chips) expect(chip.className).not.toMatch(/blue|yellow|shadow-\[/);

  fireEvent.click(screen.getByRole("button", { name: "Visited" }));
  expect(screen.getByRole("button", { name: "Visited" })).toHaveClass("bg-primary");
  expect(screen.getByRole("button", { name: "All" })).not.toHaveClass("bg-primary");
});

test("renders list of places", async () => {
  const places = [
    {
      id: 1,
      name: "Padaria Bom Pão",
      category: "bakery",
      address: "",
      status: "visited",
      created_at: "",
      updated_at: "",
      public_id: "place-1",
      latitude: "-3.1190275",
      longitude: "-60.0217314",
    },
  ];
  (placesService.list as ReturnType<typeof vi.fn>).mockResolvedValue({
    count: 1,
    next: null,
    previous: null,
    results: places,
  });
  (placesService.listMapPins as ReturnType<typeof vi.fn>).mockResolvedValue(places);
  renderPage();
  await waitFor(() => expect(screen.getByText("Padaria Bom Pão")).toBeInTheDocument());
  fireEvent.click(screen.getByRole("button", { name: "See on map" }));
  expect(screen.queryByText("Padaria Bom Pão")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "See as list" })).toBeInTheDocument();
  await waitFor(() => expect(screen.getByText("1 saved pins")).toBeInTheDocument());
  expect(screen.getByRole("button", { name: "Zoom map in" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Zoom map out" })).toBeInTheDocument();

  // MapLibre markers are native DOM elements managed by the library (not accessible buttons)
  // Interaction with individual markers is covered by visual/e2e tests

  window.dispatchEvent(new Event(PLACES_CHANGED_EVENT));

  await waitFor(() => expect(placesService.list).toHaveBeenCalledTimes(2));
});

test("filters places by status when clicking Visited", async () => {
  (placesService.list as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage);
  renderPage();

  await waitFor(() => expect(screen.getByText(/your diary is still empty/i)).toBeInTheDocument());

  (placesService.list as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage);
  fireEvent.click(screen.getByRole("button", { name: /visited/i }));

  await waitFor(() =>
    expect(placesService.list).toHaveBeenCalledWith(
      expect.objectContaining({ status: "visited" }),
    ),
  );
});

test("fills the selected All filter so its white label stays readable", async () => {
  (placesService.list as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage);
  renderPage();

  await waitFor(() => expect(screen.getByText(/your diary is still empty/i)).toBeInTheDocument());

  const allButton = screen.getByRole("button", { name: "All" });
  expect(allButton).toHaveClass("bg-primary");
  expect(allButton).not.toHaveClass("bg-surface");
});

test("searches places by text input", async () => {
  (placesService.list as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage);
  renderPage();

  await waitFor(() => expect(screen.getByText(/your diary is still empty/i)).toBeInTheDocument());

  (placesService.list as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage);
  fireEvent.change(screen.getByPlaceholderText(/search/i), {
    target: { value: "pizza" },
  });

  await waitFor(() =>
    expect(placesService.list).toHaveBeenCalledWith(
      expect.objectContaining({ search: "pizza" }),
    ),
  );
});

test("shows empty search state when search returns no results", async () => {
  (placesService.list as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage);
  renderPage();

  await waitFor(() => expect(screen.getByText(/your diary is still empty/i)).toBeInTheDocument());

  fireEvent.change(screen.getByPlaceholderText(/search/i), {
    target: { value: "xyznotfound" },
  });

  await waitFor(() => expect(screen.getByText(/no places found/i)).toBeInTheDocument());
});

test("shows error message when API fails", async () => {
  (placesService.list as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
    new Error("Network error"),
  );
  renderPage();

  await waitFor(() => expect(screen.getByText("We could not load your places.")).toBeInTheDocument());

  (placesService.list as ReturnType<typeof vi.fn>).mockResolvedValue(emptyPage);
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() => expect(screen.getByText(/your diary is still empty/i)).toBeInTheDocument());
});

test("redirects to /login when session is expired", async () => {
  const expiredError = new AxiosError(
    "Unauthorized",
    "ERR_BAD_REQUEST",
    {} as never,
    {},
    { status: 401, data: {}, statusText: "", headers: {}, config: {} as never } as never,
  );
  (placesService.list as ReturnType<typeof vi.fn>).mockRejectedValueOnce(expiredError);
  renderPage();

  await waitFor(() =>
    expect(navigateSpy).toHaveBeenCalledWith("/login", { replace: true }),
  );
});
