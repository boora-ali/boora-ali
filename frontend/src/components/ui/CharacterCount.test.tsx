import { render, screen } from "@testing-library/react";
import { CharacterCount } from "./CharacterCount";

test("is hidden while far from the limit", () => {
  const { container } = render(<CharacterCount value={"a".repeat(10)} max={200} />);
  expect(container).toBeEmptyDOMElement();
});

test("appears muted near the limit", () => {
  render(<CharacterCount value={"a".repeat(170)} max={200} />);
  const counter = screen.getByText("170/200");
  expect(counter).toHaveClass("text-muted-foreground");
  expect(counter).not.toHaveClass("text-destructive");
});

test("highlights when the limit is reached", () => {
  render(<CharacterCount value={"a".repeat(200)} max={200} />);
  expect(screen.getByText("200/200")).toHaveClass("text-destructive");
});
