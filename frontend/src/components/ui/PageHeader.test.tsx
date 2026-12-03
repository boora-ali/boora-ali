import { render, screen } from "@testing-library/react";
import { PageHeader } from "./PageHeader";

test("renders title, description and a single action", () => {
  render(
    <PageHeader
      title="Meu diário"
      description="Lugares que você salvou e visitou."
      action={<button type="button">Novo lugar</button>}
    />,
  );

  expect(screen.getByRole("heading", { level: 1, name: "Meu diário" })).toBeInTheDocument();
  expect(screen.getByText("Lugares que você salvou e visitou.")).toBeInTheDocument();
  expect(screen.getAllByRole("button")).toHaveLength(1);
});

test("omits the action area when there is no action", () => {
  render(<PageHeader title="Lixeira" />);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
