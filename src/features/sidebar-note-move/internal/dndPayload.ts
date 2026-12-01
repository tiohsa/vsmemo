/**
 * Returns true when `value` is a syntactically valid `file:` URI string with a non-root path.
 */
export function isValidFileUriString(value: unknown): value is string {
	if (typeof value !== 'string' || value.length === 0 || value.trim() !== value) {
		return false;
	}
	try {
		const parsed = new URL(value);
		return parsed.protocol === 'file:' && parsed.pathname.length > 0 && parsed.pathname !== '/';
	} catch {
		return false;
	}
}

/**
 * Filters `uriStrings` to valid `file:` URIs and deduplicates them while preserving order.
 */
export function normalizeFileUriStrings(uriStrings: readonly unknown[]): string[] {
	const seen = new Set<string>();
	const result: string[] = [];
	for (const candidate of uriStrings) {
		if (isValidFileUriString(candidate) && !seen.has(candidate)) {
			seen.add(candidate);
			result.push(candidate);
		}
	}
	return result;
}

/**
 * Serializes valid `file:` URI strings into a JSON array payload.
 */
export function serializeSidebarNotePayload(uriStrings: readonly string[]): string {
	return JSON.stringify(normalizeFileUriStrings(uriStrings));
}

/**
 * Parses and validates a Drag & Drop JSON payload, returning unique valid `file:` URI strings in order.
 */
export function parseSidebarNotePayload(raw: string): string[] {
	if (typeof raw !== 'string' || raw.trim().length === 0) {
		return [];
	}
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return [];
	}
	if (!Array.isArray(parsed)) {
		return [];
	}
	return normalizeFileUriStrings(parsed);
}
