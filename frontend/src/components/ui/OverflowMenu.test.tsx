import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { OverflowMenu } from "./OverflowMenu";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

test("lists destructive items last and runs the chosen action", async () => {
  const user = userEvent.setup();
  const onDelete = vi.fn();
  const onShare = vi.fn();
  render(
    <OverflowMenu
      label="Mais ações"
      items={[
        { label: "Excluir", onSelect: onDelete, destructive: true },
        { label: "Compartilhar", onSelect: onShare },
        { label: "Editar", onSelect: vi.fn() },
      ]}
    />,
  );

  await user.click(screen.getByRole("button", { name: "Mais ações" }));
  const items = screen.getAllByRole("menuitem").map((el) => el.textContent);
  expect(items).toEqual(["Compartilhar", "Editar", "Excluir"]);

  await user.click(screen.getByRole("menuitem", { name: "Compartilhar" }));
  expect(onShare).toHaveBeenCalledOnce();
  expect(onDelete).not.toHaveBeenCalled();
});

test("opens with the keyboard and closes with Escape", async () => {
  const user = userEvent.setup();
  render(<OverflowMenu label="Mais ações" items={[{ label: "Editar", onSelect: vi.fn() }]} />);

  screen.getByRole("button", { name: "Mais ações" }).focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("menu")).toBeInTheDocument();

  await user.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});
