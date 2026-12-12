---
title: Enforce Structured Logging & Secret Protection
impact: CRITICAL
tags:
  - logging
  - security
  - secrets
  - observability
---

# Enforce Structured Logging & Secret Protection

Raw `console.log` calls bypass structured formatting and secret redaction, while leaked credentials or `.env` access cause irreversible security incidents. Route operational logs through `src/core/logging.ts` and keep secrets out of logs and agent context.

## 1. Structured Logging Rules

1. **Ban Raw Console Output in Product Code:** Never call `console.log`, `console.error`, `console.warn`, `console.info`, or `console.debug` outside `src/core/logging.ts` (enforced by ESLint `no-console` and `rules/no-raw-console.yml`).
2. **Wrap External I/O & Failure Boundaries Only:** Log extension command failures, filesystem errors, and external boundary calls; do not add noisy logs inside pure domain or feature helpers.
3. **Log and Rethrow Errors:** When catching an operational error to log it, always rethrow or return an explicit failure result—never swallow errors into a false success.
4. **Log Summaries, Not Full Payloads:** Record command/action identifiers and metrics (`ms`, counts), never full note contents or user file trees unless required for explicit diagnostics.
5. **Standard Structured Keys:** Include `name` (`<domain>.<action>`), `requestId` (when applicable), `ms`, and normalized `err` (`{ name, message, stack }`).

**Incorrect:**
```ts
console.log("moved note", targetPath, noteBody);
```

**Correct:**
```ts
import { logger } from "./core";

logger.info("note.moved", {
  ms: elapsedMs
});
```

## 2. Zero Secrets or Raw PII in Logs & Agent Context

- **Never Log Sensitive Values:** Auth tokens, API keys, private paths outside workspace diagnostics, and raw PII must never appear in any log level.
- **Lock Down `.env*` Access:** Keep `.env*`, `*.pem`, and `*.key` in `.gitignore` and configure agent permission `deny` rules (e.g., `Read(.env*)`, `Read(**/*secret*)`) so coding agents cannot inspect live credentials.

Reference: `src/core/logging.ts`
