# AGENTS.md

Repository operating instructions for AI coding agents and developers working on VSMemo (TypeScript VS Code extension). Keep this file concise (<100 lines); non-linted rules live in `agents/rules/`.

## 1. Architecture & Directory Map

- **Mode:** `BROWNFIELD_RATCHET`
- **Dependency Rule (`->` = may import from):** `src/extension.ts` & legacy `src/*.ts` -> `src/features/<feature>/` -> `src/core/`
- **Key Paths:**
  - `src/features/<feature-id>/`: Colocated new/refactored feature modules. External imports into `*/internal/*` are forbidden by `dependency-cruiser` and ESLint; expose contracts only via `index.ts`.
  - `src/extension.ts` & `src/*.ts`: Extension entry point and preserved brownfield modules (`src/test/*.test.ts` holds legacy Mocha suites).
  - `src/core/`: Approved wrappers for VS Code APIs, filesystem, clock/timers, and structured logging (`src/core/logging.ts`). Never imports `src/features/` or entry points.
  - `sgconfig.yml`, `rules/`, `rule-tests/`: Declarative `ast-grep` YAML rules and unit tests for AST gaps and promoted Three-Strike rules.
  - `verification/`: `feature-map.json` and `verify-cli.mjs` for E2E/VS Code verification (`node verification/verify-cli.mjs --help`).
  - `package.json`: Command (`vsmemo.*`), menu, view, and configuration declarations. Keep IDs, config keys, and date-note variables (`${yyyy}`, `${MM}`, `${dd}`, `${title}`, `${ext}`) backward compatible.
  - `dist/` & `out/`: Generated build/test artifacts — never edit manually.
- **Invariants:** Markdown edits and file/folder moves must never silently alter unrelated text and must respect configured workspace-relative or absolute paths. Prefer existing dependencies over adding npm packages.

## 2. Active Rules (`agents/rules/` — cap <= 5 files; consolidate on growth)

- `agents/rules/testing-anti-patterns.md` — Read when writing or modifying tests.
- `agents/rules/logging-and-secrets.md` — Read when adding logging, external I/O, or config/secret handling.

## 3. Standard Development & Testing Workflow

1. **Confirm Acceptance Criteria First:** For non-trivial changes, confirm `SPEC.md` or task/issue acceptance criteria and boundary cases before editing code.
2. **Implement Within Boundaries:** Colocate new features under `src/features/<feature-id>/`. Prefer `ast-grep run` for syntax-aware search/refactors and `ast-grep scan` to check project rules. Never add file-level suppression directives (`eslint-disable`, `@ts-ignore`, `@ts-nocheck`, `@ts-expect-error`); rule-scoped inline `@ts-expect-error` with a reason comment is allowed only in `src/core/`.
3. **Write Behavior-Driven Tests (`agents/rules/testing-anti-patterns.md`):**
   - Test public `index.ts` entry points or extension commands, never `internal/*` implementation details.
   - Mock only external I/O boundaries (`vscode`, `fs`, clock via `sinon` stubs), never internal modules.
   - Assert concrete outputs, state transitions, and specific error types/messages (`assert.strictEqual`, `assert.deepStrictEqual`, `assert.throws(..., ErrorOrRegex)`).
   - Cover boundary/failure cases from `SPEC.md` alongside happy paths; keep feature tests concise (`<= 5` assertions, `<= 40` lines per `test()`).
4. **Update Verification Map & Run Single Verification Command:** Register user-facing commands/views in `verification/feature-map.json`, then run:
   ```bash
   pnpm run verify
   ```

## 4. Continuous Hardening (Three-Strike Rule)

- If a code review or verification failure repeats **3 or more times**, promote the rule into ESLint (`eslint.config.mjs`), `dependency-cruiser` (`.dependency-cruiser.cjs`), an `ast-grep` rule (`rules/*.yml` paired with `rule-tests/*.yml`), or a safe wrapper in `src/core/`.
- Never modify `eslint.config.mjs`, `.dependency-cruiser.cjs`, `sgconfig.yml`, `rules/`, `rule-tests/`, `agents/rules/`, `verification/`, or `.github/CODEOWNERS` to weaken checks without explicit human approval.
