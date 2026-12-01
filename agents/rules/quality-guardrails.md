---
title: Ban Suppression Directives & Preserve Extension Contracts
impact: HIGH
tags:
  - quality
  - compatibility
  - guardrails
---

# Ban Suppression Directives & Preserve Extension Contracts

Silencing TypeScript or ESLint with inline directives hides real defects and erodes deterministic gates; any unavoidable low-level runtime workaround must be isolated inside `src/core/`. In addition, VSMemo users rely on stable command IDs, configuration keys, and template variables declared in `package.json`.

## 1. No Suppression Directives Outside `src/core/`

**Incorrect (suppresses lint or type errors in feature or test code):**

```ts
// eslint-disable-next-line @typescript-eslint/no-explicit-any
// @ts-ignore
export function parseConfig(raw: any) {
	return raw.value;
}
```

**Correct (narrows types explicitly or isolates host quirks in `src/core/`):**

```ts
export function parseConfig(raw: unknown): string | undefined {
	if (typeof raw === 'object' && raw !== null && 'value' in raw) {
		const value = (raw as { value: unknown }).value;
		return typeof value === 'string' ? value : undefined;
	}
	return undefined;
}
```

## 2. Keep `package.json` Declarations & Compatibility Invariants Synchronized

- Any new or updated command, view, menu, or setting must match its TypeScript usage in `src/extension.ts` and `package.json`.
- Never rename or break existing `vsmemo.*` command IDs, configuration keys, or `${yyyy}/${MM}/${dd}/${title}/${ext}` template placeholders unless explicitly requested.
- **Three-Strike Rule:** When the same review or test mistake occurs twice, encode it in `eslint.config.mjs`, `verification/eslint-guardrails-plugin.mjs`, or a `src/core/` helper rather than adding more prose.

Reference: `AGENTS.md`, `eslint.config.mjs`
