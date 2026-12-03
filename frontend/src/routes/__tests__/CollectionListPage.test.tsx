import { vi } from "vitest";

vi.mock("../../services/collections.service");

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test } from "vitest";
import { MemoryRouter } from "react-router";
import CollectionListPage from "../CollectionListPage";
import { collectionsService } from "../../services/collections.service";

const mockService = vi.mocked(collectionsService);

const mockCollections = [
  {
    public_id: "col-1",
    name: "Cafés favoritos",
    emoji: "☕",
    description: "Os melhores cafés",
    place_count: 3,
    updated_at: "2026-01-01T00:00:00Z",
  },
];

beforeEach(() => {
  vi.clearAllMocks();
});

test("shows loading then renders collections", async () => {
  mockService.list.mockResolvedValueOnce(mockCollections);

  render(
    <MemoryRouter>
      <CollectionListPage />
    </MemoryRouter>,
  );

  await waitFor(() => expect(screen.getByText("Cafés favoritos")).toBeInTheDocument());
  expect(screen.getByText("☕")).toBeInTheDocument();
});

test("shows empty state when no collections", async () => {
  mockService.list.mockResolvedValueOnce([]);

  render(
    <MemoryRouter>
      <CollectionListPage />
    </MemoryRouter>,
  );

  await waitFor(() => expect(screen.getByText(/no collections yet/i)).toBeInTheDocument());
});

test("shows error state when list rejects", async () => {
  mockService.list.mockRejectedValueOnce(new Error("network error"));

  render(
    <MemoryRouter>
      <CollectionListPage />
    </MemoryRouter>,
  );

  // After rejection the component must render an ErrorMessage and not crash
  await waitFor(() =>
    expect(screen.queryByText(/Cafés favoritos/)).not.toBeInTheDocument(),
  );
  // The error branch renders an ErrorMessage component
  await waitFor(() =>
    expect(screen.getByText(/could not load your collections/i)).toBeInTheDocument(),
  );
});

test("keeps collection creation recoverable when the request fails", async () => {
  mockService.list.mockResolvedValueOnce([]);
  mockService.create.mockRejectedValueOnce(new Error("network error"));

  render(
    <MemoryRouter>
      <CollectionListPage />
    </MemoryRouter>,
  );

  await screen.findByText(/no collections yet/i);
  fireEvent.click(screen.getAllByRole("button", { name: /new collection/i })[0]);
  fireEvent.change(screen.getByRole("textbox", { name: /collection name/i }), { target: { value: "Coffee" } });
  fireEvent.click(screen.getByRole("button", { name: "Create collection" }));

  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/could not create the collection/i));
  expect(screen.getByRole("textbox", { name: /collection name/i })).toHaveValue("Coffee");
});

test("one primary 'New collection' action; delete lives in the overflow menu", async () => {
  mockService.list.mockResolvedValueOnce(mockCollections as never);
  render(
    <MemoryRouter>
      <CollectionListPage />
    </MemoryRouter>,
  );

  await screen.findByText("Cafés favoritos");
  expect(screen.getAllByRole("button", { name: /new collection/i })).toHaveLength(1);
  expect(screen.getByRole("button", { name: /more actions for cafés favoritos/i })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /delete collection/i })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^back$/i })).not.toBeInTheDocument();
});

test("empty name shows an inline message instead of submitting", async () => {
  mockService.list.mockResolvedValueOnce([]);
  render(
    <MemoryRouter>
      <CollectionListPage />
    </MemoryRouter>,
  );

  await screen.findByText(/no collections yet/i);
  fireEvent.click(screen.getByRole("button", { name: /new collection/i }));
  fireEvent.click(screen.getByRole("button", { name: "Create collection" }));

  expect(await screen.findByText("Enter the collection name")).toBeInTheDocument();
  expect(mockService.create).not.toHaveBeenCalled();
});
