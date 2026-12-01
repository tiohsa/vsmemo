---
title: Enforce Feature Module & Pure Logic Boundaries
impact: CRITICAL
tags:
  - architecture
  - boundaries
  - brownfield-ratchet
---

# Enforce Feature Module & Pure Logic Boundaries

Keeping pure domain/Markdown transformations independent of `vscode` runtime APIs makes business logic deterministic, fast to test, and safe to refactor. Under Brownfield Ratchet Mode, legacy files under `src/*.ts` remain undisturbed while all new or refactored features live under `src/features/<feature-id>/` with an explicit `index.ts` contract and private `internal/*` helpers.

## 1. Cross-Feature Imports Go Through `index.ts` Only

**Incorrect (reaches into another feature's private `internal/` module):**

```ts
import { normalizeSlug } from '../_reference-example/internal/slugify';
```

**Correct (imports only the feature's public `index.ts` contract):**

```ts
import { createNormalizedTag } from '../_reference-example/index';
```

## 2. Keep Pure Core Logic Independent of `vscode`

**Incorrect (imports `vscode` inside `internal/` or pure domain helpers):**

```ts
import * as vscode from 'vscode';

export function buildSafeNoteName(raw: string): string {
	return vscode.workspace.name ? `${vscode.workspace.name}-${raw}` : raw;
}
```

**Correct (passes plain strings/inputs into pure logic and keeps `vscode` in inbound handlers or `src/core/`):**

```ts
export function buildSafeNoteName(workspaceName: string | undefined, raw: string): string {
	return workspaceName ? `${workspaceName}-${raw}` : raw;
}
```

Reference: `src/features/_reference-example/`
