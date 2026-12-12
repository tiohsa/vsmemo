/**
 * Approved wrapper boundary (`src/core/`) for low-level VS Code APIs,
 * filesystem operations, logging, and clock/timer primitives.
 *
 * Rule-scoped inline suppressions with a reason comment are permitted only
 * inside `src/core/` when wrapping unavoidable host-runtime quirks.
 */
export {
	createLogger,
	logger,
	normalizeError,
	type LogLevel,
	type LogMeta,
	type LogSink,
	type Logger,
	type NormalizedError
} from "./logging";
