import { normalizeSlug } from './internal/slugify';

export const MAX_REFERENCE_TAG_LENGTH = 64;

export interface ReferenceTagInput {
	readonly label: string;
}

export interface ReferenceTagResult {
	readonly label: string;
	readonly slug: string;
}

export class ReferenceTagValidationError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'ReferenceTagValidationError';
	}
}

/**
 * Golden reference public feature entrypoint.
 * Validates inputs at the boundary and delegates pure transformation to `internal/`.
 */
export function createNormalizedTag(input: ReferenceTagInput): ReferenceTagResult {
	const trimmed = input.label.trim();
	if (trimmed.length === 0) {
		throw new ReferenceTagValidationError('Tag label must not be empty.');
	}
	if (trimmed.length > MAX_REFERENCE_TAG_LENGTH) {
		throw new ReferenceTagValidationError(
			`Tag label must be at most ${MAX_REFERENCE_TAG_LENGTH} characters.`
		);
	}

	const slug = normalizeSlug(trimmed);
	if (slug.length === 0) {
		throw new ReferenceTagValidationError('Tag label must contain at least one alphanumeric or letter character.');
	}

	return {
		label: trimmed,
		slug
	};
}
