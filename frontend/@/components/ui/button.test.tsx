import { render, screen } from "@testing-library/react";
import { Button } from "./button";

test("primary button uses the calm soft style, not the brutalist offset shadow", () => {
  render(<Button>Salvar</Button>);

  const button = screen.getByRole("button", { name: "Salvar" });
  expect(button).toHaveClass("rounded-md", "bg-primary");
  expect(button.className).not.toMatch(/shadow-\[|border-\[3px\]|uppercase|font-black/);
});

test("secondary variants are not filled with the primary color", () => {
  render(
    <>
      <Button variant="outline">Cancelar</Button>
      <Button variant="ghost">Fechar</Button>
    </>,
  );

  expect(screen.getByRole("button", { name: "Cancelar" })).not.toHaveClass("bg-primary");
  expect(screen.getByRole("button", { name: "Fechar" })).not.toHaveClass("bg-primary");
});
