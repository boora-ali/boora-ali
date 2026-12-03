import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { HelmetProvider } from "react-helmet-async";
import LandingPage from "./LandingPage";

function renderPage() {
  return render(
    <HelmetProvider>
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    </HelmetProvider>,
  );
}

describe("LandingPage", () => {
  it("calm hero: new tagline, one primary 'Criar meu diário' plus a secondary 'Entrar'", () => {
    renderPage();

    const hero = screen.getByRole("heading", { level: 1, name: "Seu diário de lugares" });
    expect(hero.className).not.toMatch(/uppercase/);
    expect(screen.queryByText(/vá\. viva\. guarde\./i)).not.toBeInTheDocument();
    expect(screen.queryByText(/BOORA ALI/)).not.toBeInTheDocument();

    const heroSection = hero.closest("section")!;
    const createLinks = Array.from(heroSection.querySelectorAll("a")).filter((a) => /criar meu diário/i.test(a.textContent ?? ""));
    expect(createLinks).toHaveLength(1);
    expect(createLinks[0]).toHaveAttribute("href", "/register");
    expect(heroSection.querySelectorAll("a.bg-primary")).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: /^entrar$/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /como funciona/i })).toHaveAttribute("href", "#como-funciona");
  });

  it("has at most four sections and marks illustrations as decorative", () => {
    const { container } = renderPage();

    expect(container.querySelectorAll("section")).toHaveLength(4);
    for (const alt of [/cartão de lugar com título/i, /cartões de privacidade/i, /diário aberto/i]) {
      expect(screen.getByAltText(alt).closest("[data-decorative]")).not.toBeNull();
    }
    expect(screen.getByText(/privado por padrão/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /como salvar lugares que quero visitar/i, level: 3 })).toBeInTheDocument();
  });
});
