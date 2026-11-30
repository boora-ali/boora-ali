import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import * as maplibregl from "maplibre-gl";
import { DiscoveryMap } from "../discovery/DiscoveryMap";
import { PlacesMap } from "./PlacesMap";
import { LocationPicker } from "../ui/LocationPicker";

describe("Map components WebGL2 fallback", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(maplibregl, "Map").mockImplementation(function () {
      const err = new Error("WebGL2 is required to display this map.");
      err.name = "GPUInitializationError";
      throw err;
    } as never);
  });

  it("renders fallback instead of crashing in DiscoveryMap when WebGL2 fails", async () => {
    render(
      <DiscoveryMap
        center={{ lat: -3.119, lng: -60.021 }}
        places={[]}
        onSearchArea={vi.fn()}
      />,
    );

    expect(
      await screen.findByText(/map unavailable on this device/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Powered by Geoapify/i)).toBeInTheDocument();
  });

  it("renders fallback instead of crashing in PlacesMap when WebGL2 fails", async () => {
    render(<PlacesMap places={[]} />);

    expect(
      await screen.findByText(/map unavailable on this device/i),
    ).toBeInTheDocument();
  });

  it("renders fallback instead of crashing in LocationPicker when WebGL2 fails", async () => {
    render(
      <LocationPicker
        label="Location"
        hint="Pick on map"
        clearLabel="Clear"
        useCurrentLocationLabel="Use current location"
        locatingLabel="Locating..."
        geolocationUnavailableMessage="Unavailable"
        geolocationDeniedMessage="Denied"
        geolocationErrorMessage="Error"
        zoomInLabel="Zoom in"
        zoomOutLabel="Zoom out"
        onChange={vi.fn()}
      />,
    );

    expect(
      await screen.findByText(/map unavailable on this device/i),
    ).toBeInTheDocument();
  });
});
