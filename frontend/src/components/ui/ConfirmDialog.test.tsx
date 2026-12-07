import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => ({ "common.cancel": "Cancelar" })[key] ?? key }),
}));

function Harness({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Excluir visita</button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Excluir esta visita?"
        description="A visita e seus itens serão removidos."
        confirmLabel="Excluir"
        destructive
        onConfirm={onConfirm}
      />
    </>
  );
}

test("focuses Cancel first, and Escape closes without confirming", async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn();
  render(<Harness onConfirm={onConfirm} />);

  const trigger = screen.getByRole("button", { name: "Excluir visita" });
  await user.click(trigger);

  expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();

  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(onConfirm).not.toHaveBeenCalled();
  expect(trigger).toHaveFocus();
});

test("confirm runs the action", async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn();
  render(<Harness onConfirm={onConfirm} />);

  await user.click(screen.getByRole("button", { name: "Excluir visita" }));
  await user.click(screen.getByRole("button", { name: "Excluir" }));
  expect(onConfirm).toHaveBeenCalledOnce();
});

test("destructive confirm is outline-style below md, not filled", async () => {
  const user = userEvent.setup();
  render(<Harness onConfirm={vi.fn()} />);
  await user.click(screen.getByRole("button", { name: "Excluir visita" }));
  const confirm = screen.getByRole("button", { name: "Excluir" });
  expect(confirm.className).toContain("max-md:bg-transparent");
  const cancel = screen.getByRole("button", { name: "Cancelar" });
  expect(cancel.compareDocumentPosition(confirm) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test("footer stacks Cancel first below md (no flex-col-reverse)", async () => {
  const user = userEvent.setup();
  render(<Harness onConfirm={vi.fn()} />);
  await user.click(screen.getByRole("button", { name: "Excluir visita" }));
  const footer = screen.getByRole("button", { name: "Cancelar" }).parentElement!;
  expect(footer.className).not.toContain("flex-col-reverse");
  expect(footer.className).toContain("flex-col");
  expect(footer.className).toContain("md:flex-row");
});
