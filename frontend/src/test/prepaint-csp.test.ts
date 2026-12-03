import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";

/**
 * The pre-paint script in index.html (dark + calm before first paint) is allowed by
 * a sha256 hash in the nginx CSP. Editing the script without updating the hash would
 * silently block it in production; this test keeps the two in sync.
 */
const FRONTEND = resolve(__dirname, "../..");

test("index.html pre-paint script hash is allow-listed in nginx CSP", () => {
  const html = readFileSync(resolve(FRONTEND, "index.html"), "utf8");
  const match = html.match(/<script>([^<]+)<\/script>/);
  expect(match, "inline pre-paint <script> missing from index.html").not.toBeNull();

  const hash = `sha256-${createHash("sha256").update(match![1]).digest("base64")}`;
  const nginx = readFileSync(resolve(FRONTEND, "nginx.conf"), "utf8");
  expect(nginx).toContain(`'${hash}'`);
});

test("pre-paint script applies dark and data-calm from storage", () => {
  const html = readFileSync(resolve(FRONTEND, "index.html"), "utf8");
  const code = html.match(/<script>([^<]+)<\/script>/)![1];

  localStorage.setItem("theme", "dark");
  localStorage.setItem("boora:calm", "1");
  document.documentElement.className = "";
  document.documentElement.removeAttribute("data-calm");

  new Function(code)();

  expect(document.documentElement.classList.contains("dark")).toBe(true);
  expect(document.documentElement.hasAttribute("data-calm")).toBe(true);

  localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.removeAttribute("data-calm");
});
