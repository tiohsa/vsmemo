import * as assert from 'assert';
import { buildRenamedFilename, isFileInDirectory } from '../pathUtils';

suite('pathUtils helpers', () => {
	test('checks direct directory membership with isFileInDirectory', () => {
		assert.strictEqual(isFileInDirectory('/ws/notes/archive/a.md', '/ws/notes/archive'), true);
		assert.strictEqual(isFileInDirectory('/ws/notes/archive/sub/a.md', '/ws/notes/archive'), false);
		assert.strictEqual(isFileInDirectory('/ws/notes/inbox/a.md', '/ws/notes/archive'), false);
		assert.strictEqual(isFileInDirectory('', '/ws/notes/archive'), false);
	});

	test('builds non-colliding _N filenames with buildRenamedFilename', () => {
		const existing = new Set(['note.md', 'note_1.md', 'readme', 'readme_1']);
		assert.strictEqual(buildRenamedFilename('note.md', existing), 'note_2.md');
		assert.strictEqual(buildRenamedFilename('fresh.md', existing), 'fresh_1.md');
		assert.strictEqual(buildRenamedFilename('readme', existing), 'readme_2');
	});
});
