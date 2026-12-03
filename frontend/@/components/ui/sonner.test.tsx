import { act, render, screen } from "@testing-library/react";
import { toast } from "sonner";
import { Toaster } from "./sonner";

test("only one toast is visible: a newer one replaces the older", async () => {
  render(<Toaster />);

  act(() => {
    toast.success("Lugar salvo");
    toast.success("Visita salva");
  });

  expect(await screen.findByText("Visita salva")).toBeInTheDocument();
  const visible = document.querySelectorAll('[data-sonner-toast][data-visible="true"]');
  expect(visible).toHaveLength(1);
});
