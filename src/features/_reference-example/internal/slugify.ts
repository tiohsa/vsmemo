/**
 * Internal slug normalization helper for `_reference-example`.
 * Kept pure (no `vscode` imports) and private behind `index.ts`.
 */
export function normalizeSlug(raw: string): string {
	return raw
		.trim()
		.toLowerCase()
		.replace(/[\s_]+/g, '-')
		.replace(/[^a-z0-9\p{Letter}\p{Number}-]/gu, '')
		.replace(/-+/g, '-')
		.replace(/^-+|-+$/g, '');
}
