import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router";

import { BackButton } from "./BackButton";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => ({ "common.back": "Voltar" })[key] ?? key }),
}));

test("shows a single back control and no separate home button", () => {
  render(
    <MemoryRouter>
      <BackButton />
    </MemoryRouter>,
  );

  expect(screen.getAllByRole("button")).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Voltar" })).toBeInTheDocument();
});

test("without in-app history it goes to the logical parent (fallback)", () => {
  render(
    <MemoryRouter initialEntries={["/places/new"]}>
      <Routes>
        <Route path="/places/new" element={<BackButton fallbackTo="/places" />} />
        <Route path="/places" element={<p>Meu diário</p>} />
      </Routes>
    </MemoryRouter>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
  expect(screen.getByText("Meu diário")).toBeInTheDocument();
});

test("checks whether navigation is allowed before going back", () => {
  const onBeforeNavigate = vi.fn(() => false);
  render(
    <MemoryRouter>
      <BackButton onBeforeNavigate={onBeforeNavigate} />
    </MemoryRouter>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
  expect(onBeforeNavigate).toHaveBeenCalledOnce();
});
