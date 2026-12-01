---
title: Prevent AI Coding Agent Test Anti-Patterns
impact: CRITICAL
tags:
  - testing
  - quality
  - anti-patterns
---

# Prevent AI Coding Agent Test Anti-Patterns

Tests in VSMemo use Mocha (`suite`/`test`), Node `assert`, and `sinon`. Tests must verify observable behavior against `SPEC.md` contracts rather than mirroring implementation details or relying on hollow assertions and excessive mocks. Static test linters in `eslint.config.mjs` enforce these constraints in CI.

## 1. No Tautological Tests or Private Internal Imports

Test through the feature's public entrypoint (`index.ts`), never by importing `internal/*` or duplicating internal formulas to compute expected values.

**Incorrect:**

```ts
import * as assert from 'assert';
import { normalizeSlug } from './internal/slugify';

test('normalizes slug', () => {
	const raw = 'My Note';
	assert.strictEqual(normalizeSlug(raw), raw.toLowerCase().replace(/\s+/g, '-'));
});
```

**Correct:**

```ts
import * as assert from 'assert';
import { createNormalizedTag } from './index';

test('normalizes ASCII label into trimmed label and lowercase slug', () => {
	const result = createNormalizedTag({ label: '  Meeting Notes 2026  ' });
	assert.deepStrictEqual(result, { label: 'Meeting Notes 2026', slug: 'meeting-notes-2026' });
});
```

## 2. No Excessive Mocking of Internal Modules

Only stub external I/O boundaries (`vscode.window`, `vscode.workspace`, `fs.promises`, `sinon.useFakeTimers`). Never mock internal feature modules or rely solely on call-count spies without verifying observable state or output.

**Incorrect:**

```ts
sinon.stub('./internal/slugify', 'normalizeSlug').returns('demo');
```

**Correct:**

```ts
const sandbox = sinon.createSandbox();
sandbox.stub(vscode.window, 'showTextDocument').resolves();
```

## 3. No Hollow Assertions (`assert.ok(x)` / Bare `assert.throws(fn)`)

Always assert concrete domain values, state transitions, and specific error classes, regexes, or validators.

**Incorrect:**

```ts
test('validates tag', () => {
	const res = createNormalizedTag({ label: 'Notes' });
	assert.ok(res);
	assert.throws(() => createNormalizedTag({ label: '   ' }));
});
```

**Correct:**

```ts
test('rejects empty labels with ReferenceTagValidationError', () => {
	assert.throws(
		() => createNormalizedTag({ label: '   ' }),
		(err: unknown) => err instanceof ReferenceTagValidationError && err.message === 'Tag label must not be empty.'
	);
});
```

## 4. Cover Boundary & Failure Cases (Not Only Happy Paths)

Include `SPEC.md` edge cases (whitespace-only inputs, path-traversal filenames, Unicode letters, max-length boundaries, missing workspace folders) alongside happy-path tests.

## 5. Prevent Copy-Paste Test Bloat

Keep every `test()` block concise (`<= 5` `assert.*` calls and `<= 40` lines in `src/features/**/*.test.ts`). Legacy files listed in the brownfield ratchet baseline in `eslint.config.mjs` are grandfathered only; never add new files to that exemption.

Reference: `src/features/_reference-example/referenceExample.test.ts`
