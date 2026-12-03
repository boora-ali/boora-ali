import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { HelmetProvider } from "react-helmet-async";
import PrivacyPolicyPage from "./PrivacyPolicyPage";

describe("PrivacyPolicyPage", () => {
  it("lists Geoapify as processor of approximate location (not stored)", () => {
    render(
      <HelmetProvider>
        <MemoryRouter>
          <PrivacyPolicyPage />
        </MemoryRouter>
      </HelmetProvider>,
    );

    expect(screen.getByText(/Geoapify/i)).toBeInTheDocument();
    expect(screen.getByText(/approximate location.*not stored/i)).toBeInTheDocument();
  });

  it("readable column with a table of contents that links to every section", () => {
    render(
      <HelmetProvider>
        <MemoryRouter>
          <PrivacyPolicyPage />
        </MemoryRouter>
      </HelmetProvider>,
    );

    const main = screen.getByRole("main");
    expect(main).toHaveClass("max-w-[62ch]", "leading-[1.6]");
    expect(screen.getByRole("heading", { level: 1 }).textContent?.trim()).toBe("Política de privacidade");

    const toc = screen.getByRole("navigation", { name: "Nesta página" });
    const links = Array.from(toc.querySelectorAll("a"));
    expect(links.length).toBeGreaterThan(5);
    for (const link of links) {
      const target = document.querySelector(link.getAttribute("href")!);
      expect(target?.tagName).toBe("SECTION");
    }
  });
});
