import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { vi } from "vitest";
import { UnsavedChangesProvider } from "./UnsavedChangesProvider";
import { useUnsavedChangesWarning } from "../hooks/useUnsavedChangesWarning";
import { BackButton } from "../components/ui/BackButton";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) =>
      ({
        "common.back": "Voltar",
        "unsavedChanges.title": "Sair sem salvar?",
        "unsavedChanges.keepEditing": "Continuar editando",
        "unsavedChanges.leave": "Sair sem salvar",
      })[key] ?? key,
  }),
}));

function DirtyForm({ dirty }: { dirty: boolean }) {
  useUnsavedChangesWarning(dirty);
  return (
    <>
      <BackButton fallbackTo="/places" />
      <p>Formulário</p>
    </>
  );
}

function renderAt(dirty: boolean) {
  return render(
    <MemoryRouter initialEntries={["/places/new"]}>
      <UnsavedChangesProvider>
        <Routes>
          <Route path="/places/new" element={<DirtyForm dirty={dirty} />} />
          <Route path="/places" element={<p>Meu diário</p>} />
        </Routes>
      </UnsavedChangesProvider>
    </MemoryRouter>,
  );
}

test("dirty form + Voltar opens the calm dialog; 'Continuar editando' stays", async () => {
  const user = userEvent.setup();
  renderAt(true);

  await user.click(screen.getByRole("button", { name: "Voltar" }));
  expect(screen.getByRole("dialog", { name: "Sair sem salvar?" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Continuar editando" })).toHaveFocus();

  await user.click(screen.getByRole("button", { name: "Continuar editando" }));
  expect(screen.getByText("Formulário")).toBeInTheDocument();
  expect(screen.queryByText("Meu diário")).not.toBeInTheDocument();
});

test("'Sair sem salvar' leaves to the parent screen", async () => {
  const user = userEvent.setup();
  renderAt(true);

  await user.click(screen.getByRole("button", { name: "Voltar" }));
  await user.click(screen.getByRole("button", { name: "Sair sem salvar" }));
  expect(screen.getByText("Meu diário")).toBeInTheDocument();
});

test("a clean form leaves immediately without asking", async () => {
  const user = userEvent.setup();
  renderAt(false);

  await user.click(screen.getByRole("button", { name: "Voltar" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByText("Meu diário")).toBeInTheDocument();
});
