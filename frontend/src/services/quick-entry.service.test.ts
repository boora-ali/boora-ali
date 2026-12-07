import { beforeEach, describe, expect, test, vi } from "vitest";
import { quickEntryService } from "./quick-entry.service";
import { visitsService } from "./visits.service";
import { visitItemsService } from "./visit-items.service";
import { api } from "./api";

vi.mock("./api", () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const response = {
  place_public_id: "p1",
  visit_public_id: "v1",
  item_public_ids: ["i1"],
};

describe("quickEntryService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.post).mockResolvedValue({ data: response });
  });

  test("posts to /quick-entry/ and returns data", async () => {
    const payload = { place: { name: "Café" }, would_return: null, items: [] };
    const result = await quickEntryService.create(payload);
    expect(api.post).toHaveBeenCalledWith("/quick-entry/", payload);
    expect(result).toEqual(response);
  });

  test("normalizes price comma to dot", async () => {
    await quickEntryService.create({
      place: { public_id: "abc" },
      items: [{ name: "Bolo", price: "8,50" }, { name: "Chá", price: 3 }, { name: "Água" }],
    });
    const sent = vi.mocked(api.post).mock.calls[0][1] as { items: { price?: string }[] };
    expect(sent.items[0].price).toBe("8.50");
    expect(sent.items[1].price).toBe("3");
    expect(sent.items[2].price).toBeUndefined();
  });
});

describe("restore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.post).mockResolvedValue({ data: undefined });
  });

  test("visits restore", async () => {
    await visitsService.restore("v1");
    expect(api.post).toHaveBeenCalledWith("/visits/v1/restore/");
  });

  test("visit items restore", async () => {
    await visitItemsService.restore("i1");
    expect(api.post).toHaveBeenCalledWith("/visit-items/i1/restore/");
  });
});
