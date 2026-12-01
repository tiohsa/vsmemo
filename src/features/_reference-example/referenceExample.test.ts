import * as assert from 'assert';
import {
	createNormalizedTag,
	MAX_REFERENCE_TAG_LENGTH,
	ReferenceTagValidationError
} from './index';

suite('Reference example feature', () => {
	test('normalizes ASCII label into trimmed label and lowercase slug', () => {
		const result = createNormalizedTag({ label: '  Meeting Notes 2026  ' });

		assert.deepStrictEqual(result, {
			label: 'Meeting Notes 2026',
			slug: 'meeting-notes-2026'
		});
	});

	test('preserves Unicode letters while normalizing separators', () => {
		const result = createNormalizedTag({ label: '開発 メモ_v2!' });

		assert.strictEqual(result.label, '開発 メモ_v2!');
		assert.strictEqual(result.slug, '開発-メモ-v2');
	});

	test('rejects empty or whitespace-only labels with ReferenceTagValidationError', () => {
		assert.throws(
			() => createNormalizedTag({ label: '   ' }),
			(err: unknown) =>
				err instanceof ReferenceTagValidationError &&
				err.message === 'Tag label must not be empty.'
		);
	});

	test('rejects symbol-only labels that produce an empty slug', () => {
		assert.throws(
			() => createNormalizedTag({ label: '--- !!! ---' }),
			ReferenceTagValidationError
		);
	});

	test('accepts label at max length and rejects length 65', () => {
		const exactBoundary = 'a'.repeat(MAX_REFERENCE_TAG_LENGTH);
		const overBoundary = 'a'.repeat(MAX_REFERENCE_TAG_LENGTH + 1);

		assert.strictEqual(createNormalizedTag({ label: exactBoundary }).slug, exactBoundary);
		assert.throws(
			() => createNormalizedTag({ label: overBoundary }),
			/at most 64 characters/
		);
	});
});
