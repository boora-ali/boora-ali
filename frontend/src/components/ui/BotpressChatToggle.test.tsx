import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { BotpressChatToggle } from "./BotpressChatToggle";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => ({ "chat.aiMode": "Assistente", "chat.humanMode": "Pessoa" })[key] ?? key,
  }),
}));

afterEach(() => {
  delete window.botpress;
});

test("the assistant never opens by itself; only an explicit tap opens it", () => {
  const open = vi.fn();
  window.botpress = { open, close: vi.fn() };

  render(<BotpressChatToggle />);
  expect(open).not.toHaveBeenCalled();
  expect(document.querySelector('[id^="bp-web-widget"], #webchat')).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Assistente" }));
  expect(open).toHaveBeenCalledOnce();
});
