import { describe, expect, it } from "vitest";
import { formatBBox } from "./discovery.service";

describe("formatBBox", () => {
  it("rounds outward so a small high-zoom viewport never collapses", () => {
    const bbox = { south: -3.13045, west: -60.02345, north: -3.12955, east: -60.02255 };
    expect(formatBBox(bbox)).toBe("-3.131,-60.024,-3.129,-60.022");
  });

  it("keeps values already on the grid unchanged", () => {
    const bbox = { south: -3.131, west: -60.024, north: -3.129, east: -60.022 };
    expect(formatBBox(bbox)).toBe("-3.131,-60.024,-3.129,-60.022");
  });
});
