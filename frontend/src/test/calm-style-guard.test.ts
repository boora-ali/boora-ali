import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { expect, test } from "vitest";

/**
 * calm-rebrand guard: the neo-brutalist patterns must not come back.
 * Scans production source (not tests) in src/ and the shadcn primitives in @/.
 */
const FRONTEND = resolve(__dirname, "../..");
const ROOTS = [join(FRONTEND, "src"), join(FRONTEND, "@")];

const FORBIDDEN: Array<[string, RegExp]> = [
  ["thick outline border-[3px]", /border-(?:[trblxy]-)?\[3px\]/],
  ["hard offset shadow", /shadow-\[\d+px_\d+px_0_/],
  ["--color-shadow token", /--color-shadow/],
  ["font-fraunces (Impact)", /font-fraunces/],
  ["font-black", /\bfont-black\b/],
  ["uppercase utility", /(?<![\w-])uppercase(?![\w-])/],
  ["css text-transform uppercase", /text-transform:\s*uppercase/],
  ["css hard offset box-shadow", /box-shadow:\s*-?\d+px\s+-?\d+px\s+0(?:px)?\s+(?:#|var|rgb|currentColor|black)/i],
  ["css thick border", /border(?:-(?:top|right|bottom|left))?(?:-width)?:\s*[3-9]px/],
];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    if (!/\.(tsx|css)$/.test(name)) return [];
    if (/\.test\.tsx?$/.test(name)) return [];
    return [path];
  });
}

test("no neo-brutalist styles remain in production source", () => {
  const offenders: string[] = [];
  for (const file of ROOTS.flatMap(walk)) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, index) => {
      for (const [label, pattern] of FORBIDDEN) {
        if (pattern.test(line)) {
          offenders.push(`${relative(FRONTEND, file)}:${index + 1} ${label}`);
        }
      }
    });
  }
  expect(offenders).toEqual([]);
});
