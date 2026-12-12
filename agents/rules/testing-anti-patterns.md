---
title: Prevent AI Coding Agent Test Anti-Patterns
impact: CRITICAL
tags:
  - testing
  - quality
  - anti-patterns
---

# Prevent AI Coding Agent Test Anti-Patterns

Tests in VSMemo use Mocha (`suite`/`test`), Node `assert`, and `sinon`. Tests must verify observable behavior against `SPEC.md` or task/issue acceptance criteria rather than mirroring implementation details or relying on hollow assertions, excessive mocks, or bloated copy-paste blocks. Static checks (`eslint`, `dependency-cruiser`, `ast-grep`) enforce rules 1, 3, and import/mock/length proxies for 2 and 5; anti-pattern 4 and semantic judgment are enforced via acceptance-criteria traceability and code review.

## 1. No Tautological Tests or Private Internal Imports

Test through the feature's public entrypoint (`index.ts`) or extension commands, never by importing `internal/*` or duplicating internal formulas to compute expected values.

**Incorrect:**
```ts
import * as assert from "assert";
import { normalizeSlug } from "./internal/slugify";

test("normalizes slug", () => {
  const raw = "My Note";
  assert.strictEqual(normalizeSlug(raw), raw.toLowerCase().replace(/\s+/g, "-"));
});
```

**Correct:**
```ts
import * as assert from "assert";
import { createNormalizedTag } from "./index";

test("normalizes ASCII label into trimmed label and lowercase slug", () => {
  const result = createNormalizedTag({ label: "  Meeting Notes 2026  " });
  assert.deepStrictEqual(result, { label: "Meeting Notes 2026", slug: "meeting-notes-2026" });
});
```

## 2. No Excessive Mocking of Internal Modules

Only mock or stub external I/O boundaries (`vscode.window`, `vscode.workspace`, `fs.promises`, `sinon.useFakeTimers`). Never mock internal feature modules or rely solely on call-count spies without verifying observable state or output.

**Incorrect:**
```ts
sinon.stub("./internal/slugify", "normalizeSlug").returns("demo");
```

**Correct:**
```ts
const sandbox = sinon.createSandbox();
sandbox.stub(vscode.window, "showTextDocument").resolves();
```

## 3. No Hollow Assertions (`assert.ok(x)` / Bare `assert.throws`)

Always assert concrete domain values, state transitions, and specific error classes, regexes, or validators.

**Incorrect:**
```ts
test("validates tag", () => {
  const res = createNormalizedTag({ label: "Notes" });
  assert.ok(res);
  assert.throws(() => createNormalizedTag({ label: "   " }));
});
```

**Correct:**
```ts
test("rejects empty labels with ValidationError", () => {
  assert.throws(
    () => createNormalizedTag({ label: "   " }),
    (err: unknown) => err instanceof ValidationError && err.message === "Tag label must not be empty."
  );
});
```

## 4. Cover Boundary & Failure Cases (Not Only Happy Paths)

Every feature test suite must trace to `SPEC.md` or task/issue acceptance criteria and cover boundary/edge cases (whitespace-only inputs, path-traversal filenames, Unicode letters, max-length boundaries, missing workspace folders) alongside happy paths.

## 5. No Copy-Paste Test Bloat

Keep each test case focused on a single behavior (`<= 5` assertions and `<= 40` lines per `test()` block in `src/features/**/*.test.ts`). Extract shared setup into factories or helpers rather than copying legacy monolithic test files.

Reference: `SPEC.md`, `rules/test-no-hollow-assert.yml`, `rules/test-no-internal-mock.yml`
