import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { BottomNav } from "./BottomNav";
import { TopNav } from "./TopNav";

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

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) =>
      ({
        "nav.discover": "Descobrir",
        "nav.diary": "Diário",
        "nav.collections": "Coleções",
        "nav.primary": "Navegação principal",
        "nav.mobile": "Navegação",
        "account.menu.open": "Abrir menu da conta",
      })[key] ?? key,
  }),
}));

vi.mock("./NotificationBell", () => ({
  NotificationBell: () => <button type="button">Notificações</button>,
}));

describe("Responsive navigation", () => {
  it("mobile bar shows exactly the three destinations, with labels always visible", () => {
    render(
      <MemoryRouter initialEntries={["/places/abc"]}>
        <BottomNav />
      </MemoryRouter>,
    );

    const nav = screen.getByRole("navigation", { name: "Navegação" });
    expect(nav).toHaveClass("md:hidden");
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["Descobrir", "Diário", "Coleções"]);
    expect(screen.getByRole("link", { name: "Diário" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Descobrir" })).not.toHaveAttribute("aria-current");
  });

  it("top bar shows the sentence-case wordmark, active soft pill and account controls", () => {
    render(
      <MemoryRouter initialEntries={["/descobrir"]}>
        <TopNav />
      </MemoryRouter>,
    );

    const wordmark = screen.getByText("Boora Ali");
    expect(wordmark.className).not.toMatch(/uppercase/);

    const nav = screen.getByRole("navigation", { name: "Navegação principal" });
    const discoverLink = within(nav).getByRole("link", { name: "Descobrir" });
    expect(discoverLink).toHaveAttribute("aria-current", "page");
    expect(discoverLink.className).not.toMatch(/shadow-\[|uppercase/);
    expect(screen.getByRole("button", { name: "Notificações" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir menu da conta" })).toBeInTheDocument();
  });
});
