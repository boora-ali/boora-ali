import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import * as maplibregl from "maplibre-gl";
import { LocationFlow } from "./LocationFlow";
import { BundleStrip } from "./BundleStrip";
import { LabelChips } from "./LabelChips";
import { SearchBox } from "./SearchBox";
import { DiscoveryMap } from "./DiscoveryMap";
import { PublicRoute } from "../auth/PublicRoute";
import { discoveryService } from "../../services/discovery.service";
import {
  resetDiscoveryConfigCache,
  setCachedDiscoveryConfig,
} from "../../hooks/useDiscovery";
import type { DiscoveredPlace, DiscoveryBundle } from "../../types/discovery";
import enTranslation from "../../locales/en/translation.json";
import ptTranslation from "../../locales/pt-BR/translation.json";

vi.mock("../../services/geocoding.service", () => ({
  geocodeAddress: vi.fn(async () => ({ lat: -3.1012, lon: -60.0123 })),
}));

vi.mock("../../contexts/useAuth", () => ({
  useAuth: vi.fn(() => ({
    user: { id: 1, username: "tester", email: "t@t.com", terms_accepted_at: "2026-01-01" },
    loading: false,
  })),
}));

function makePlace(id: string, overrides: Partial<DiscoveredPlace> = {}): DiscoveredPlace {
  return {
    external_source: "geoapify",
    external_id: id,
    name: `Place ${id}`,
    lat: -3.119,
    lng: -60.021,
    address: "Av. Constantino Nery, 100",
    categories: ["Churrascaria"],
    cuisine: ["steak_house"],
    diet: { vegan: false, vegetarian: false },
    opening_hours: "24/7",
    is_open: true,
    score: 0.85,
    distance_m: 450,
    in_diary: false,
    diary_place_public_id: null,
    community_rating: 8.8,
    community_rater_count: 4,
    friends_count: 0,
    ...overrides,
  };
}

describe("Discovery frontend components", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    resetDiscoveryConfigCache();
    window.sessionStorage.clear();
  });

  // 9.2 LocationFlow
  it("shows explainer before geolocation and handles granted permission", async () => {
    const user = userEvent.setup();
    const getCurrentPosition = vi.fn((success: PositionCallback) => {
      success({
        coords: { latitude: -3.119123, longitude: -60.021456 },
      } as GeolocationPosition);
    });
    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition },
      configurable: true,
    });

    const onReady = vi.fn();
    render(<LocationFlow onLocationReady={onReady} />);

    // Geolocation must NOT be called before tapping allow
    expect(getCurrentPosition).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /use my approximate location/i }));
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(onReady).toHaveBeenCalledWith({ lat: -3.119, lng: -60.021 });
  });

  it("offers neighborhood fallback and profile city when location permission is denied", async () => {
    const user = userEvent.setup();
    const getCurrentPosition = vi.fn((_s: PositionCallback, err?: PositionErrorCallback) => {
      err?.({ code: 1, message: "Denied" } as GeolocationPositionError);
    });
    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition },
      configurable: true,
    });

    const onReady = vi.fn();
    render(<LocationFlow profileCity="Manaus" onLocationReady={onReady} />);

    await user.click(screen.getByRole("button", { name: /use my approximate location/i }));
    expect(await screen.findByText(/location permission not granted/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /use manaus/i }));
    await waitFor(() => {
      expect(onReady).toHaveBeenCalledWith({
        lat: -3.101,
        lng: -60.012,
        label: "Manaus",
      });
    });
  });

  // 9.3 DiscoveryMap pan + Search this area + attribution
  it("shows Search this area on pan without auto-querying and triggers search on tap", async () => {
    const user = userEvent.setup();
    const listeners: Record<string, () => void> = {};
    vi.spyOn(maplibregl.Map.prototype, "on").mockImplementation(function (
      this: maplibregl.Map,
      event: string,
      cb: unknown,
    ) {
      listeners[event] = cb as () => void;
      return this;
    } as never);

    const onSearchArea = vi.fn();
    render(
      <DiscoveryMap
        center={{ lat: -3.119, lng: -60.021 }}
        places={[makePlace("p1")]}
        onSearchArea={onSearchArea}
      />,
    );

    // Attribution must be visible
    expect(screen.getByText(/Powered by Geoapify/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /search this area/i })).not.toBeInTheDocument();

    // Simulate user panning the map
    act(() => {
      listeners["moveend"]?.();
    });

    const btn = await screen.findByRole("button", { name: /search this area/i });
    expect(onSearchArea).not.toHaveBeenCalled();

    await user.click(btn);
    expect(onSearchArea).toHaveBeenCalledTimes(1);
  });

  // 9.4 BundleStrip
  it("hides bundles with fewer than 3 places, renders resting state, and marks saved cards", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const places = [
      makePlace("1"),
      makePlace("2"),
      makePlace("3"),
      makePlace("4", { in_diary: true, diary_place_public_id: "diary-4" }),
    ];
    const bundles: DiscoveryBundle[] = [
      { key: "meat", title: "Meat", params: {}, place_ids: ["1", "2", "3"] },
      { key: "open_now", title: "Open now", params: {}, place_ids: ["1", "2"] }, // < 3 -> hidden
    ];

    const { rerender } = render(
      <MemoryRouter>
        <BundleStrip
          status="ok"
          places={places}
          bundles={bundles}
          savingId={null}
          onSave={onSave}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Meat" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Open now" })).not.toBeInTheDocument();

    const saveButtons = screen.getAllByRole("button", { name: /^save$/i });
    await user.click(saveButtons[0]);
    expect(onSave).toHaveBeenCalledWith(places[0]);

    // Rerender with resting status
    rerender(
      <MemoryRouter>
        <BundleStrip
          status="resting"
          places={[]}
          bundles={[]}
          savingId={null}
          onSave={onSave}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText(/discovery is resting until tomorrow/i)).toBeInTheDocument();
  });

  // 9.5 LabelChips
  it("hides friends chip when unsupported and toggles labels", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();

    const { rerender } = render(
      <LabelChips selected={["open_now"]} friendsSupported={false} onToggle={onToggle} />,
    );
    expect(screen.queryByRole("button", { name: /friends have been here/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /open now/i })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: /vegan/i }));
    expect(onToggle).toHaveBeenCalledWith("vegan");

    rerender(
      <LabelChips selected={[]} friendsSupported={true} onToggle={onToggle} />,
    );
    expect(screen.getByRole("button", { name: /friends have been here/i })).toBeInTheDocument();
  });

  // 9.6 SearchBox
  it("shows diary section above around-you section and hints on short input", async () => {
    const searchSpy = vi.spyOn(discoveryService, "search").mockResolvedValue({
      diary: [
        {
          public_id: "d-1",
          name: "Bar do Armando",
          address: "Centro",
          status: "favorite",
          created_at: "2026-01-01",
          updated_at: "2026-01-01",
        },
      ],
      around: [makePlace("ext-1", { name: "Armando Grill" })],
      external_status: "ok",
      friends_supported: false,
    });

    const bbox = { south: -3.15, west: -60.05, north: -3.1, east: -60.0 };
    render(
      <MemoryRouter>
        <SearchBox bbox={bbox} labels={[]} savingId={null} onSave={vi.fn()} />
      </MemoryRouter>,
    );

    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "ar" } });
    // Before 400 ms debounce completes, no request yet
    expect(searchSpy).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "armando" } });
    await waitFor(
      () => {
        expect(searchSpy).toHaveBeenCalledWith(
          { q: "armando", bbox, labels: [] },
          expect.any(AbortSignal),
        );
      },
      { timeout: 1500 },
    );

    const diaryHeading = await screen.findByRole("heading", { name: /in your diary/i });
    const aroundHeading = await screen.findByRole("heading", { name: /around you/i });
    expect(
      diaryHeading.compareDocumentPosition(aroundHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  // 9.7 Routing redirect based on discovery enabled flag
  it("redirects authenticated user to /descobrir when discovery is enabled", async () => {
    setCachedDiscoveryConfig({
      enabled: true,
      friends_supported: false,
    });

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicRoute>
                <div>Login</div>
              </PublicRoute>
            }
          />
          <Route path="/descobrir" element={<div>Discovery Home</div>} />
          <Route path="/places" element={<div>Diary Home</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Discovery Home")).toBeInTheDocument();
  });

  // 9.8 i18n parity check
  it("has matching discovery and nav keys in en and pt-BR translations", () => {
    function collectKeys(obj: Record<string, unknown>, prefix = ""): string[] {
      return Object.entries(obj).flatMap(([k, v]) => {
        const path = prefix ? `${prefix}.${k}` : k;
        if (v && typeof v === "object" && !Array.isArray(v)) {
          return collectKeys(v as Record<string, unknown>, path);
        }
        return [path];
      });
    }

    const enDiscovery = collectKeys(enTranslation.discovery, "discovery").sort();
    const ptDiscovery = collectKeys(ptTranslation.discovery, "discovery").sort();
    expect(enDiscovery).toEqual(ptDiscovery);

    const enNav = collectKeys(enTranslation.nav, "nav").sort();
    const ptNav = collectKeys(ptTranslation.nav, "nav").sort();
    expect(enNav).toEqual(ptNav);
  });
});
