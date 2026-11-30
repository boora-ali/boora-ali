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
});
