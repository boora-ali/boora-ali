import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

/** 7.3: calm mode and OS reduced motion are enforced once, at the root, in CSS. */
const css = readFileSync(resolve(__dirname, "../index.css"), "utf8");

test("reduced-motion media query stops animations and transitions", () => {
  const block = css.match(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/);
  expect(block).not.toBeNull();
  expect(block![1]).toMatch(/animation[^;]*none !important/);
  expect(block![1]).toMatch(/transition[^;]*none !important/);
});

test("calm mode stops motion, hides decorative media and softens the accent", () => {
  expect(css).toMatch(/html\[data-calm\][^{]*\*[^{]*\{[^}]*animation[^;]*none !important/);
  expect(css).toMatch(/html\[data-calm\][^{]*\*[^{]*\{[^}]*transition[^;]*none !important/);
  expect(css).toMatch(/html\[data-calm\] \[data-decorative\][^{]*\{[^}]*display:\s*none/);
  expect(css).toMatch(/html\[data-calm\]\s*\{[^}]*--color-primary:/);
});

test("default mode keeps one authored moment: interactive cards lift; calm and reduced motion keep them still", () => {
  expect(css).toMatch(/@utility card-lift\s*\{[\s\S]*?box-shadow:\s*var\(--shadow-lift\)/);
  expect(css).toMatch(/html\[data-calm\] \.card-lift:hover[^{]*\{[^}]*transform:\s*none/);
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.card-lift:hover[^{]*\{[^}]*transform:\s*none/);
});
