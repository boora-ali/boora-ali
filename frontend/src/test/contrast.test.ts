import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const css = readFileSync(resolve(__dirname, "../index.css"), "utf8");

function block(selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`selector not found: ${selector}`);
  const vars: Record<string, string> = {};
  for (const [, name, value] of match[1].matchAll(/(--color-[\w-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    vars[name] = value;
  }
  return vars;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const light = block(":root");
const dark = { ...light, ...block(".dark") };
const calm = { ...light, ...block("html[data-calm]") };
const calmDark = { ...dark, ...block("html[data-calm].dark") };

const themes = { light, dark, calm, calmDark };
const WHITE = "#FFFFFF";

describe.each(Object.entries(themes))("%s theme contrast (WCAG AA)", (name, t) => {
  test("text on background and surface", () => {
    expect(contrast(t["--color-text"], t["--color-background"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t["--color-text"], t["--color-surface"])).toBeGreaterThanOrEqual(4.5);
  });

  test("muted text on background and surface", () => {
    expect(contrast(t["--color-muted"], t["--color-background"])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t["--color-muted"], t["--color-surface"])).toBeGreaterThanOrEqual(4.5);
  });

  test("label on primary button", () => {
    const onPrimary = name.toLowerCase().includes("dark") ? t["--color-background"] : WHITE;
    expect(contrast(onPrimary, t["--color-primary"])).toBeGreaterThanOrEqual(4.5);
  });
});
