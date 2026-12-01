# Agent Rules Directory

Modular engineering rules for VSMemo. Each rule file follows `_template.md` and corresponds directly to automated checks in `eslint.config.mjs` and `verification/`.

## Sections

- **architecture** (`architecture-boundaries.md`): Dependency direction, `src/features/<id>/index.ts` vs `internal/*`, pure logic isolation from `vscode`, and `src/core/` wrappers.
- **quality** (`quality-guardrails.md`): Suppression-directive bans, `package.json` compatibility invariants, and the Three-Strike Rule.
- **testing** (`testing-anti-patterns.md`): Blocking the 5 AI test anti-patterns in Mocha + Node `assert` + `sinon` suites.
