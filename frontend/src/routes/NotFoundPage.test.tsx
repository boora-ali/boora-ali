import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { AuthCtx } from "../contexts/auth";
import NotFoundPage from "./NotFoundPage";

function renderWithUser(user: unknown) {
  return render(
    <AuthCtx.Provider value={{ user } as never}>
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    </AuthCtx.Provider>,
  );
}

test("signed-in: one button back to the diary", () => {
  renderWithUser({ username: "ana" });

  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("We could not find this page");
  const links = screen.getAllByRole("link");
  expect(links).toHaveLength(1);
  expect(links[0]).toHaveTextContent("Go to my diary");
  expect(links[0]).toHaveAttribute("href", "/places");
  expect(screen.queryByText("404")).not.toBeInTheDocument();
});

test("signed-out: one button to the home page", () => {
  renderWithUser(null);

  const links = screen.getAllByRole("link");
  expect(links).toHaveLength(1);
  expect(links[0]).toHaveTextContent("Go to the home page");
  expect(links[0]).toHaveAttribute("href", "/");
});

test("works outside AuthProvider (public share errors)", () => {
  render(
    <MemoryRouter>
      <NotFoundPage />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link")).toHaveAttribute("href", "/");
});
