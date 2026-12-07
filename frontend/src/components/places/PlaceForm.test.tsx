import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, vi } from "vitest";
import { PlaceForm } from "./PlaceForm";
import { categoriesService } from "../../services/categories.service";
import { geocodeAddress } from "../../services/geocoding.service";

vi.mock("../../services/categories.service");
vi.mock("../../services/geocoding.service", () => ({ geocodeAddress: vi.fn() }));

beforeEach(() => {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("disclosure:") || key.startsWith("draft:")) localStorage.removeItem(key);
  }
  (geocodeAddress as ReturnType<typeof vi.fn>).mockResolvedValue(null);
  (categoriesService.listAll as ReturnType<typeof vi.fn>).mockResolvedValue([
    { public_id: "11111111-1111-4111-8111-111111111111", name: "Cafeteria" },
    { public_id: "22222222-2222-4222-8222-222222222222", name: "Restaurante" },
    { public_id: "33333333-3333-4333-8333-333333333333", name: "Museu" },
    { public_id: "44444444-4444-4444-8444-444444444444", name: "Parque" },
    { public_id: "55555555-5555-4555-8555-555555555555", name: "Praia" },
    { public_id: "66666666-6666-4666-8666-666666666666", name: "Teatro" },
    { public_id: "77777777-7777-4777-8777-777777777777", name: "Trilha" },
  ]);
});

const submitForm = () =>
  fireEvent.submit(screen.getByRole("button", { name: "Save place" }).closest("form")!);
const openMoreDetails = () => fireEvent.click(screen.getByRole("button", { name: "More details" }));
const openMap = () => fireEvent.click(screen.getByRole("button", { name: "Adjust on map" }));

test("initial render shows only name, 'have you been?', 'where is it?' and 'More details'", () => {
  render(<PlaceForm onSubmit={async () => {}} />);

  const name = screen.getByLabelText(/^name/i);
  expect(name).toHaveAttribute("aria-required", "true");
  expect(screen.getByText("(required)")).toBeInTheDocument();
  expect(screen.getByRole("radiogroup", { name: "Have you been there?" })).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Want to go" })).toHaveAttribute("aria-checked", "true");
  expect(screen.getByRole("radio", { name: "I've been" })).toHaveAttribute("aria-checked", "false");
  expect(screen.getByLabelText("Where is it?")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Find location" })).toBeInTheDocument();

  const more = screen.getByRole("button", { name: "More details" });
  expect(more).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByLabelText(/instagram/i)).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/notes/i)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Use my location" })).not.toBeInTheDocument();
  expect(screen.queryByText(/optional/i)).not.toBeInTheDocument();
});

test("More details reveals the rest; the map mounts only after 'Adjust on map'", async () => {
  render(<PlaceForm onSubmit={async () => {}} />);
  openMoreDetails();

  expect(screen.getByRole("button", { name: "More details" })).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByLabelText("Instagram URL")).toBeInTheDocument();
  expect(screen.getByLabelText("Notes")).toBeInTheDocument();
  expect(await screen.findByRole("button", { name: "Cafeteria" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Favorite" })).toHaveAttribute("aria-pressed", "false");
  expect(screen.queryByRole("button", { name: "Use my location" })).not.toBeInTheDocument();

  openMap();
  expect(screen.getByRole("button", { name: "Use my location" })).toBeInTheDocument();
});

test("the More details open state is remembered", () => {
  const { unmount } = render(<PlaceForm onSubmit={async () => {}} />);
  openMoreDetails();
  unmount();
  render(<PlaceForm onSubmit={async () => {}} />);
  expect(screen.getByRole("button", { name: "More details" })).toHaveAttribute("aria-expanded", "true");
});

test("editing a favorite place and saving untouched keeps status favorite", async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<PlaceForm initial={{ name: "Casa", status: "favorite" }} onSubmit={onSubmit} />);

  expect(screen.getByRole("radio", { name: "I've been" })).toHaveAttribute("aria-checked", "true");
  submitForm();

  await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ status: "favorite" })));
});

test("status chips and markers map to the place statuses", async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<PlaceForm initial={{ name: "Casa" }} onSubmit={onSubmit} />);

  fireEvent.click(screen.getByRole("radio", { name: "I've been" }));
  openMoreDetails();
  fireEvent.click(screen.getByRole("button", { name: "Would not return" }));
  expect(screen.getByRole("button", { name: "Would not return" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Favorite" }));
  fireEvent.click(screen.getByRole("button", { name: "Favorite" }));
  submitForm();

  await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ status: "visited" })));
});

test("selected chips use the outline style, not coral fill", async () => {
  render(<PlaceForm onSubmit={async () => {}} />);
  const want = screen.getByRole("radio", { name: "Want to go" });
  expect(want.className).toContain("bg-primary/10");
  expect(want.className).not.toContain("text-primary-foreground");
  expect(want.className).toContain("min-h-11");
  openMoreDetails();
  const chip = await screen.findByRole("button", { name: "Cafeteria" });
  fireEvent.click(chip);
  expect(chip.className).toContain("bg-primary/10");
  expect(chip.className).not.toContain("text-primary-foreground");
});

test("pasting a Google Maps link sends maps_url and an empty address", async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<PlaceForm initial={{ name: "Lugar", address: "Rua velha" }} onSubmit={onSubmit} />);

  fireEvent.change(screen.getByLabelText("Where is it?"), { target: { value: "https://maps.app.goo.gl/x" } });
  submitForm();

  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ maps_url: "https://maps.app.goo.gl/x", address: "" }),
    ),
  );
  expect(onSubmit.mock.calls[0][0]).not.toHaveProperty("where");
});

test("typing an address sends address", async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<PlaceForm initial={{ name: "Lugar" }} onSubmit={onSubmit} />);

  fireEvent.change(screen.getByLabelText("Where is it?"), { target: { value: "Rua 10 de Julho, 567" } });
  submitForm();

  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ address: "Rua 10 de Julho, 567", maps_url: "" }),
    ),
  );
});

test("'Find location' geocodes the address without saving", async () => {
  (geocodeAddress as ReturnType<typeof vi.fn>).mockResolvedValue({ lat: -3.1, lon: -60.02 });
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<PlaceForm initial={{ name: "Lugar" }} onSubmit={onSubmit} />);

  fireEvent.change(screen.getByLabelText("Where is it?"), { target: { value: "Rua 10 de Julho, 567" } });
  fireEvent.click(screen.getByRole("button", { name: "Find location" }));

  expect(await screen.findByText("Location found.")).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
  submitForm();
  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ latitude: "-3.1", longitude: "-60.02" })),
  );
});

test("'Find location' on a short Maps link explains it is read on save and does not save", async () => {
  const onSubmit = vi.fn();
  render(<PlaceForm initial={{ name: "Lugar", maps_url: "https://maps.app.goo.gl/x" }} onSubmit={onSubmit} />);

  fireEvent.click(screen.getByRole("button", { name: "Find location" }));

  expect(await screen.findByText("This link will be read when you save.")).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
});

test("more than eight categories use a searchable list with keyboard selection", async () => {
  const user = userEvent.setup();
  const many = Array.from({ length: 12 }, (_, i) => ({
    public_id: `aaaaaaaa-aaaa-4aaa-8aaa-${String(i).padStart(12, "0")}`,
    name: i === 7 ? "Cachoeira" : `Categoria ${i}`,
  }));
  (categoriesService.listAll as ReturnType<typeof vi.fn>).mockResolvedValue(many);
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<PlaceForm initial={{ name: "Lugar" }} onSubmit={onSubmit} />);
  openMoreDetails();

  await user.click(await screen.findByRole("button", { name: "Category" }));
  await user.type(screen.getByRole("combobox", { name: /search category/i }), "cacho");
  expect(screen.getAllByRole("option")).toHaveLength(1);
  await user.keyboard("{Enter}");

  expect(screen.getByRole("button", { name: "Remove Cachoeira" })).toBeInTheDocument();
  await user.keyboard("{Escape}");
  submitForm();
  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ category_ids: ["aaaaaaaa-aaaa-4aaa-8aaa-000000000007"] }),
    ),
  );
});

test("requires name before submitting: inline message with focus on the field", async () => {
  const onSubmit = vi.fn();
  render(<PlaceForm onSubmit={onSubmit} />);

  submitForm();

  await waitFor(() => {
    expect(screen.getByText("Enter the place name")).toBeInTheDocument();
  });
  expect(screen.getByLabelText(/^name/i)).toHaveFocus();
  expect(onSubmit).not.toHaveBeenCalled();
});

test("character counters stay hidden while far from the limit", () => {
  render(<PlaceForm onSubmit={async () => {}} />);

  expect(screen.queryByText(/^\d+\/\d+$/)).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText(/^name/i), { target: { value: "a".repeat(170) } });
  expect(screen.getByText("170/200")).toBeInTheDocument();
});

test("a server error keeps every typed value and shows one message", async () => {
  const onSubmit = vi.fn().mockRejectedValue(new Error("boom"));
  render(<PlaceForm onSubmit={onSubmit} />);
  openMoreDetails();

  fireEvent.change(screen.getByLabelText(/^name/i), { target: { value: "Café da esquina" } });
  fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "Pão de queijo bom" } });
  submitForm();

  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  expect(await screen.findByText(/could not save the place/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/^name/i)).toHaveValue("Café da esquina");
  expect(screen.getByLabelText("Notes")).toHaveValue("Pão de queijo bom");
});

test("submits selected category IDs and raw text values", async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<PlaceForm onSubmit={onSubmit} />);
  openMoreDetails();

  fireEvent.change(screen.getByLabelText(/^name/i), {
    target: { value: `<img src=x onerror=alert(1)>` },
  });
  fireEvent.click(await screen.findByRole("button", { name: "Cafeteria" }));
  fireEvent.change(screen.getByLabelText("Instagram URL"), { target: { value: `javascript:alert(1)` } });
  fireEvent.change(screen.getByLabelText("Where is it?"), { target: { value: `"><svg onload=alert(1)>` } });
  fireEvent.change(screen.getByLabelText("Notes"), {
    target: { value: `<iframe srcdoc="<script>alert(1)</script>">` },
  });

  submitForm();

  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: `<img src=x onerror=alert(1)>`,
        category_ids: ["11111111-1111-4111-8111-111111111111"],
        instagram_url: `javascript:alert(1)`,
        address: `"><svg onload=alert(1)>`,
        notes: `<iframe srcdoc="<script>alert(1)</script>">`,
      }),
    );
  });
});

test("accepts short Google Maps URLs without clearing manual coordinates", async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  const shortUrl = "https://maps.app.goo.gl/KaeiRuA7EwybcJCu7";

  render(
    <PlaceForm
      initial={{ name: "Casa monsenhor", maps_url: shortUrl, latitude: "-3.10", longitude: "-60.02" }}
      onSubmit={onSubmit}
    />,
  );

  expect(screen.getByLabelText("Where is it?")).toHaveValue(shortUrl);
  submitForm();

  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ maps_url: shortUrl, latitude: "-3.10", longitude: "-60.02" }),
    ),
  );
});

test("changing to a short Google Maps link clears the pin (backend will resolve)", async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  const shortUrl = "https://maps.app.goo.gl/KaeiRuA7EwybcJCu7";

  render(
    <PlaceForm
      initial={{
        name: "Casa monsenhor",
        maps_url: "https://www.google.com/maps/@-3.10,-60.02,17z",
        latitude: "-3.10",
        longitude: "-60.02",
      }}
      onSubmit={onSubmit}
    />,
  );

  fireEvent.change(screen.getByLabelText("Where is it?"), { target: { value: shortUrl } });
  submitForm();

  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ maps_url: shortUrl, latitude: null, longitude: null }),
    ),
  );
});

test("shows the saved pin when the map is opened", () => {
  render(
    <PlaceForm
      initial={{ name: "Casa monsenhor", latitude: "-3.10", longitude: "-60.02" }}
      onSubmit={vi.fn()}
    />,
  );
  openMoreDetails();
  openMap();
  expect(screen.getByText("-3.1000000, -60.0200000")).toBeInTheDocument();
});

test("offers a stored draft and restores it only on Continue", () => {
  localStorage.setItem(
    "draft:place:new",
    JSON.stringify({ v: 1, savedAt: new Date().toISOString(), values: { name: "Rascunho", status: "visited" } }),
  );
  render(<PlaceForm draftKey="place:new" onSubmit={vi.fn()} />);

  expect(screen.getByLabelText(/^name/i)).toHaveValue("");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByLabelText(/^name/i)).toHaveValue("Rascunho");
  expect(screen.getByRole("radio", { name: "I've been" })).toHaveAttribute("aria-checked", "true");
});

test("a successful save clears the draft", async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<PlaceForm draftKey="place:new" onSubmit={onSubmit} />);
  fireEvent.change(screen.getByLabelText(/^name/i), { target: { value: "Café" } });
  await waitFor(() => expect(localStorage.getItem("draft:place:new")).not.toBeNull());

  submitForm();
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  await new Promise((resolve) => setTimeout(resolve, 700));
  expect(localStorage.getItem("draft:place:new")).toBeNull();
});
