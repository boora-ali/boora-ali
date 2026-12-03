import { render } from "@testing-library/react";
import { Skeleton } from "./Skeleton";

test("skeleton is decorative and only shimmers when motion is allowed", () => {
  const { container } = render(<Skeleton className="h-4" />);
  const el = container.firstElementChild as HTMLElement;

  expect(el).toHaveAttribute("aria-hidden", "true");
  expect(el).toHaveClass("motion-safe:skeleton-shimmer");
  // never an unconditional animation
  expect(el.className.split(" ").some((c) => c.startsWith("animate-"))).toBe(false);
  expect(el).not.toHaveClass("skeleton-shimmer");
});
