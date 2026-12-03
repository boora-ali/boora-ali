import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import { AccountMenu } from "./AccountMenu";

vi.mock("../../contexts/useAuth", () => ({
  useAuth: () => ({
    user: {
      username: "smovisk",
      email: "smovisk@gmail.com",
      display_name: "Smovisk",
      nickname: "",
    },
    logout: vi.fn(),
  }),
}));

vi.mock("./NotificationBell", () => ({ NotificationBell: () => <button type="button">Notificações</button> }));
vi.mock("../ui/LanguageToggle", () => ({ LanguageToggle: () => <div>PT EN</div> }));
vi.mock("../ui/DarkModeToggle", () => ({ DarkModeToggle: () => <div>Modo escuro</div> }));
vi.mock("../ui/CalmModeToggle", () => ({ CalmModeToggle: () => <div>Modo calmo</div> }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => ({
      "account.menu.open": "Abrir menu da conta",
      "account.menu.account": "Conta",
      "account.menu.trash": "Lixeira",
      "account.menu.language": "Idioma",
      "account.menu.appearance": "Aparência",
      "account.menu.logout": "Sair",
      "account.photoAlt": "Foto de perfil",
    })[key] ?? key,
  }),
}));

test("opens on click with the fixed item order, logout last", async () => {
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <AccountMenu />
    </MemoryRouter>,
  );

  expect(screen.queryByTestId("account-menu")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Abrir menu da conta" }));

  const menu = screen.getByTestId("account-menu");
  const text = menu.textContent ?? "";
  const order = ["Conta", "Lixeira", "Aparência", "Modo escuro", "Modo calmo", "Idioma", "Sair"].map((label) =>
    text.indexOf(label),
  );
  expect(order.every((pos) => pos >= 0)).toBe(true);
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  expect(menu.className).not.toMatch(/shadow-\[|border-\[3px\]/);

  await user.keyboard("{Escape}");
  expect(screen.queryByTestId("account-menu")).not.toBeInTheDocument();
});
