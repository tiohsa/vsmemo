# AGENTS.md

Repository operating instructions for AI coding agents and developers working on VSMemo (TypeScript VS Code extension). Keep this file concise (<100 lines); detailed patterns live in `agents/rules/`.

## 1. Architecture & Directory Map

- **Mode:** `BROWNFIELD_RATCHET` (legacy `src/*.ts` and `src/test/*.test.ts` remain in place; all new features and tests follow strict boundaries).
- **Dependency Rule:** Keep VS Code integration (`vscode.window`, `vscode.workspace`, `vscode.commands`, Webviews) separate from pure core/domain logic (`src/features/*/internal/`, `src/contracts/`, and pure legacy modules).
- **Key Paths:**
  - `src/extension.ts`: Extension entry point wiring commands, providers, and configuration.
  - `src/features/<feature-id>/`: New/refactored colocated features. Expose contracts only via `index.ts`; cross-feature or test imports into `internal/*` are forbidden by ESLint.
  - `src/core/`: Approved wrapper boundary for low-level VS Code/fs/clock APIs (only location allowed to use suppression comments).
  - `src/contracts/`: Shared serializable DTOs and schemas (zero `vscode` imports).
  - `src/*.ts` & `src/test/*.test.ts`: Existing brownfield modules and Mocha tests (subject to ratchet baseline).
  - `package.json`: Command, menu, view, and configuration declarations. Keep IDs and config keys backward compatible and in sync with TypeScript.
  - `dist/` & `out/`: Generated build/test artifacts — **never edit manually**.
  - `verification/`: `feature-map.json`, `eslint-guardrails-plugin.mjs`, and `verify-cli.mjs`.
- **Golden Reference:** Before creating a new feature or test, inspect `src/features/_reference-example/` and imitate its exact structure (`index.ts`, `internal/`, `*.test.ts`).

## 2. Preserved Repository Invariants

- Existing command IDs (`vsmemo.*`), configuration keys, and date-note template variables (`${yyyy}`, `${MM}`, `${dd}`, `${title}`, `${ext}`) must remain backward compatible.
- Markdown edits and file/folder moves must never silently alter unrelated text and must respect configured workspace-relative/absolute paths.
- Prefer existing dependencies and platform APIs; avoid adding npm packages without clear justification.

## 3. Standard Development & Testing Workflow

1. **Freeze Specification First (`SPEC.md`):** For non-trivial features or fixes, define Goal, Non-goals, Acceptance Criteria, Boundary Cases, and Required Tests before editing code.
2. **Implement Within Boundaries:** Colocate new features under `src/features/<feature-id>/`. Never bypass TypeScript or ESLint with `@ts-ignore`, `@ts-expect-error`, or `eslint-disable` outside `src/core/`.
3. **Write Behavior-Driven Tests (`agents/rules/testing-anti-patterns.md`):**
   - Import only public `index.ts` entrypoints, never `internal/*`.
   - Mock only external I/O boundaries (`vscode`, `fs`, clock via `sinon` stubs), never internal modules.
   - Use concrete assertions (`assert.strictEqual`, `assert.deepStrictEqual`, `assert.throws(..., ErrorClassOrRegex)`); avoid bare `assert.ok(x)` or bare `assert.throws(fn)`.
   - Keep each `test()` focused (max 5 assertions, max 40 lines in `src/features/**/*.test.ts`) and cover `SPEC.md` boundary/error cases.
4. **Update Verification Map & Run Single Gate:** Register user-facing commands/views in `verification/feature-map.json`, then run:
   ```bash
   pnpm run verify:all
   ```

## 4. Continuous Hardening (Three-Strike Rule)

- If a review finding or verification failure repeats **2 or more times**, promote it into a static rule in `eslint.config.mjs` / `verification/eslint-guardrails-plugin.mjs` or a safe helper in `src/core/`.
- Never weaken `eslint.config.mjs`, `agents/rules/`, `verification/`, or `.github/CODEOWNERS` without explicit human approval.
