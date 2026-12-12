export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogSink {
	appendLine(value: string): void;
}

export interface NormalizedError {
	name: string;
	message: string;
	stack?: string;
}

export interface LogMeta {
	requestId?: string;
	ms?: number;
	err?: unknown;
	[key: string]: unknown;
}

export interface Logger {
	debug(name: string, meta?: LogMeta): void;
	info(name: string, meta?: LogMeta): void;
	warn(name: string, meta?: LogMeta): void;
	error(name: string, meta?: LogMeta): void;
}

const defaultSink: LogSink = {
	appendLine(value: string): void {
		console.log(value);
	}
};

/**
 * Normalize an unknown thrown value into a serializable error summary.
 */
export function normalizeError(err: unknown): NormalizedError {
	if (err instanceof Error) {
		return {
			name: err.name,
			message: err.message,
			stack: err.stack
		};
	}
	return {
		name: "UnknownError",
		message: String(err)
	};
}

/**
 * Create a structured JSON logger backed by an output channel or console sink.
 */
export function createLogger(sink: LogSink = defaultSink): Logger {
	function write(level: LogLevel, name: string, meta?: LogMeta): void {
		const entry: Record<string, unknown> = {
			timestamp: new Date().toISOString(),
			level,
			name
		};

		if (meta) {
			for (const [key, value] of Object.entries(meta)) {
				if (key === "err" && value !== undefined) {
					entry.err = normalizeError(value);
				} else if (value !== undefined) {
					entry[key] = value;
				}
			}
		}

		sink.appendLine(JSON.stringify(entry));
	}

	return {
		debug: (name, meta) => write("debug", name, meta),
		info: (name, meta) => write("info", name, meta),
		warn: (name, meta) => write("warn", name, meta),
		error: (name, meta) => write("error", name, meta)
	};
}

export const logger: Logger = createLogger();
