import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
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

vi.mock("./NotificationBell", () => ({
  NotificationBell: () => <button type="button">Notifications</button>,
}));
vi.mock("../ui/LanguageToggle", () => ({ LanguageToggle: () => <div>PT EN</div> }));
vi.mock("../ui/DarkModeToggle", () => ({ DarkModeToggle: () => <div>Dark mode</div> }));

describe("Responsive navigation", () => {
  it("renders BottomNav only on mobile viewports (md:hidden) and marks active route", () => {
    render(
      <MemoryRouter initialEntries={["/places"]}>
        <BottomNav />
      </MemoryRouter>,
    );

    const nav = screen.getByRole("navigation", { name: "Mobile navigation" });
    expect(nav).toHaveClass("md:hidden");
    expect(screen.getByRole("link", { name: /diary/i })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /discover/i })).not.toHaveAttribute("aria-current");
  });

  it("renders TopNav only on desktop viewports (hidden md:block) with active state and embedded AccountMenu", () => {
    render(
      <MemoryRouter initialEntries={["/descobrir"]}>
        <TopNav />
      </MemoryRouter>,
    );

    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    const header = nav.closest("header");
    expect(header).toHaveClass("hidden", "md:block");

    const discoverLink = screen.getByRole("link", { name: /discover/i });
    expect(discoverLink).toHaveAttribute("aria-current", "page");
    expect(discoverLink).toHaveClass("bg-primary");
    expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument();
  });
});
