import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ALLOWED_APP_FILES = new Set([
  "page.jsx",
  "layout.jsx",
  "error.jsx",
  "loading.jsx",
  "not-found.jsx",
  "globals.css",
]);

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

test("no file in src/components or src/app imports directly from @/data", () => {
  const dirs = [path.join(ROOT, "src/components"), path.join(ROOT, "src/app")];
  const violations = [];
  for (const dir of dirs) {
    for (const file of walkFiles(dir)) {
      if (!/\.(js|jsx)$/.test(file)) continue;
      const content = fs.readFileSync(file, "utf8");
      if (/from\s+["']@\/data(\/|["'])/.test(content)) {
        violations.push(path.relative(ROOT, file));
      }
    }
  }
  assert.deepEqual(
    violations,
    [],
    `Found direct @/data imports in components/app: ${violations.join(", ")}`
  );
});

test("src/app contains only Next.js routing files and globals.css", () => {
  const appDir = path.join(ROOT, "src/app");
  const invalid = [];
  for (const file of walkFiles(appDir)) {
    const base = path.basename(file);
    if (!ALLOWED_APP_FILES.has(base)) {
      invalid.push(path.relative(ROOT, file));
    }
  }
  assert.deepEqual(
    invalid,
    [],
    `Found non-routing files in src/app: ${invalid.join(", ")}`
  );
});
