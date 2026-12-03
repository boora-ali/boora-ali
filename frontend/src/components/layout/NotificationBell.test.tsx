import { render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { NotificationBell } from "./NotificationBell";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, opts?: { count?: number }) =>
      key === "notifications.unreadLabel" ? `Notificações, ${opts?.count} não lidas` : key,
  }),
}));

vi.mock("../../hooks/useNotifications", () => ({
  useNotifications: () => ({
    notifications: [{ id: 1, title: "Nova visita", body: "…" }],
    unreadCount: 3,
    markRead: vi.fn(),
    markAllRead: vi.fn(),
  }),
}));

test("unread notifications show a static badge with an accessible count", () => {
  render(<NotificationBell />);

  expect(screen.getByRole("button", { name: "Notificações, 3 não lidas" })).toBeInTheDocument();
  const badge = screen.getByTestId("notification-badge");
  expect(badge).toHaveTextContent("3");
  expect(badge.className).not.toMatch(/animate-|bg-destructive/);
});
