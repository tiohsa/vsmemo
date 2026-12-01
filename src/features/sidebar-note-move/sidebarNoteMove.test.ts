import * as assert from 'assert';
import * as sinon from 'sinon';
import * as vscode from 'vscode';
import {
	createDestinationDropController,
	createSidebarNoteDragController,
	parseSidebarNoteUris,
	resolveSidebarNoteUris,
	serializeSidebarNoteUris,
	SIDEBAR_NOTE_DND_MIME
} from './index';

function fakeContext(): vscode.ExtensionContext {
	return {} as vscode.ExtensionContext;
}

function asTreeItems(items: readonly unknown[]): readonly vscode.TreeItem[] {
	return items as readonly vscode.TreeItem[];
}

function createDestinationTarget(key: string): vscode.TreeItem {
	const item = new vscode.TreeItem(key);
	(item as vscode.TreeItem & { destinationKey?: string }).destinationKey = key;
	return item;
}

function extractDestinationKey(target: unknown): string | undefined {
	if (typeof target !== 'object' || target === null || !('destinationKey' in target)) {
		return undefined;
	}
	const key = (target as { destinationKey?: unknown }).destinationKey;
	return typeof key === 'string' && key.length > 0 ? key : undefined;
}

suite('resolveSidebarNoteUris - drag target resolution', () => {
	test('resolves single and multiple file note URIs in order', () => {
		const noteA = vscode.Uri.file('/workspace/notes/a.md');
		const noteB = vscode.Uri.file('/workspace/notes/b.md');
		assert.deepStrictEqual(resolveSidebarNoteUris([{ uri: noteA }]), [noteA]);
		assert.deepStrictEqual(resolveSidebarNoteUris([{ uri: noteA }, { uri: noteB }]), [noteA, noteB]);
	});

	test('filters out group headers, non-file URIs, and duplicates preserving order', () => {
		const noteA = vscode.Uri.file('/workspace/notes/a.md');
		const noteB = vscode.Uri.file('/workspace/notes/b.md');
		const untitled = vscode.Uri.parse('untitled:Untitled-1');
		const result = resolveSidebarNoteUris([
			{ id: 'vsmemo.notes.pinned' }, { uri: noteA }, { uri: untitled }, { uri: noteB }, { uri: noteA }
		]);
		assert.deepStrictEqual(result, [noteA, noteB]);
	});

	test('returns empty array for empty or non-note selection', () => {
		assert.deepStrictEqual(resolveSidebarNoteUris([]), []);
		assert.deepStrictEqual(resolveSidebarNoteUris([{ id: 'vsmemo.notes.recent' }]), []);
	});
});

suite('DND payload serialization and parsing', () => {
	test('round-trips valid file URIs preserving order', () => {
		const noteA = vscode.Uri.file('/workspace/notes/a.md');
		const noteB = vscode.Uri.file('/workspace/notes/b.md');
		const payload = serializeSidebarNoteUris([noteA, noteB, noteA]);
		const parsed = parseSidebarNoteUris(payload);
		assert.deepStrictEqual(parsed.map(u => u.toString()), [noteA.toString(), noteB.toString()]);
	});

	test('discards malformed JSON and non-array payloads', () => {
		assert.deepStrictEqual(parseSidebarNoteUris('{malformed'), []);
		assert.deepStrictEqual(parseSidebarNoteUris(''), []);
		assert.deepStrictEqual(parseSidebarNoteUris('{"uri":"file:///workspace/notes/a.md"}'), []);
		assert.deepStrictEqual(parseSidebarNoteUris('"file:///workspace/notes/a.md"'), []);
	});

	test('discards non-strings, non-file URIs, and duplicate strings', () => {
		const raw = JSON.stringify([
			123, null, 'untitled:Untitled-1', 'https://example.com/a.md',
			'file:///', 'file:///workspace/notes/a.md', 'file:///workspace/notes/b.md', 'file:///workspace/notes/a.md'
		]);
		const parsed = parseSidebarNoteUris(raw);
		assert.deepStrictEqual(parsed.map(u => u.toString()), [
			'file:///workspace/notes/a.md',
			'file:///workspace/notes/b.md'
		]);
	});
});

suite('createSidebarNoteDragController', () => {
	test('configures dragMimeTypes and empty dropMimeTypes', () => {
		const controller = createSidebarNoteDragController();
		assert.deepStrictEqual(controller.dragMimeTypes, [SIDEBAR_NOTE_DND_MIME]);
		assert.deepStrictEqual(controller.dropMimeTypes, []);
	});

	test('writes deduplicated note URIs to DataTransfer on drag', async () => {
		const controller = createSidebarNoteDragController();
		const transfer = new vscode.DataTransfer();
		const noteA = vscode.Uri.file('/workspace/notes/a.md');
		const noteB = vscode.Uri.file('/workspace/notes/b.md');
		await controller.handleDrag?.(
			asTreeItems([{ id: 'vsmemo.notes.recent' }, { uri: noteA }, { uri: noteB }, { uri: noteA }]),
			transfer,
			new vscode.CancellationTokenSource().token
		);
		const raw = await transfer.get(SIDEBAR_NOTE_DND_MIME)?.asString();
		assert.strictEqual(raw, JSON.stringify([noteA.toString(), noteB.toString()]));
	});

	test('does not write to DataTransfer when selection has no valid file notes', async () => {
		const controller = createSidebarNoteDragController();
		const transfer = new vscode.DataTransfer();
		await controller.handleDrag?.(
			asTreeItems([{ id: 'vsmemo.notes.pinned' }, { uri: vscode.Uri.parse('untitled:Untitled-1') }]),
			transfer,
			new vscode.CancellationTokenSource().token
		);
		assert.strictEqual(transfer.get(SIDEBAR_NOTE_DND_MIME), undefined);
	});
});

suite('createDestinationDropController - configuration and single drop', () => {
	test('configures dropMimeTypes and empty dragMimeTypes', () => {
		const controller = createDestinationDropController({
			context: fakeContext(),
			getDestinationKey: extractDestinationKey
		});
		assert.deepStrictEqual(controller.dragMimeTypes, []);
		assert.deepStrictEqual(controller.dropMimeTypes, [SIDEBAR_NOTE_DND_MIME]);
	});

	test('passes single dragged note and context to moveExecutor', async () => {
		const context = fakeContext();
		const moveExecutor = sinon.stub().resolves();
		const dropController = createDestinationDropController({
			context, getDestinationKey: extractDestinationKey, moveExecutor
		});
		const noteA = vscode.Uri.file('/workspace/notes/a.md');
		const transfer = new vscode.DataTransfer();
		transfer.set(SIDEBAR_NOTE_DND_MIME, new vscode.DataTransferItem(JSON.stringify([noteA.toString()])));
		await dropController.handleDrop?.(createDestinationTarget('Inbox'), transfer, new vscode.CancellationTokenSource().token);
		assert.strictEqual(moveExecutor.callCount, 1);
		assert.strictEqual(moveExecutor.firstCall.args[0].context, context);
		assert.strictEqual(moveExecutor.firstCall.args[0].fixedDestinationKey, 'Inbox');
		assert.strictEqual(moveExecutor.firstCall.args[0].selectedUri.toString(), noteA.toString());
		assert.deepStrictEqual(moveExecutor.firstCall.args[0].allSelectedUris.map((u: vscode.Uri) => u.toString()), [noteA.toString()]);
	});
});

suite('createDestinationDropController - multi drop integration', () => {
	test('passes multiple dragged notes from handleDrag to moveExecutor', async () => {
		const moveExecutor = sinon.stub().resolves();
		const dragController = createSidebarNoteDragController();
		const dropController = createDestinationDropController({
			context: fakeContext(), getDestinationKey: extractDestinationKey, moveExecutor
		});
		const transfer = new vscode.DataTransfer();
		const noteA = vscode.Uri.file('/workspace/notes/a.md');
		const noteB = vscode.Uri.file('/workspace/notes/b.md');
		await dragController.handleDrag?.(asTreeItems([{ uri: noteA }, { uri: noteB }]), transfer, new vscode.CancellationTokenSource().token);
		await dropController.handleDrop?.(createDestinationTarget('Archive'), transfer, new vscode.CancellationTokenSource().token);
		assert.strictEqual(moveExecutor.callCount, 1);
		assert.strictEqual(moveExecutor.firstCall.args[0].fixedDestinationKey, 'Archive');
		assert.strictEqual(moveExecutor.firstCall.args[0].selectedUri.toString(), noteA.toString());
		assert.deepStrictEqual(moveExecutor.firstCall.args[0].allSelectedUris.map((u: vscode.Uri) => u.toString()), [noteA.toString(), noteB.toString()]);
	});
});

suite('createDestinationDropController - ignored targets', () => {
	test('ignores drop when target is undefined or non-destination item', async () => {
		const moveExecutor = sinon.stub().resolves();
		const dropController = createDestinationDropController({
			context: fakeContext(), getDestinationKey: extractDestinationKey, moveExecutor
		});
		const transfer = new vscode.DataTransfer();
		transfer.set(SIDEBAR_NOTE_DND_MIME, new vscode.DataTransferItem(JSON.stringify(['file:///workspace/notes/a.md'])));
		const token = new vscode.CancellationTokenSource().token;
		await dropController.handleDrop?.(undefined, transfer, token);
		await dropController.handleDrop?.(new vscode.TreeItem('移動先を確認してください'), transfer, token);
		assert.strictEqual(moveExecutor.called, false);
	});
});

suite('createDestinationDropController - ignored payloads', () => {
	test('ignores drop when payload is missing or empty array', async () => {
		const moveExecutor = sinon.stub().resolves();
		const dropController = createDestinationDropController({
			context: fakeContext(), getDestinationKey: extractDestinationKey, moveExecutor
		});
		const target = createDestinationTarget('Inbox');
		const token = new vscode.CancellationTokenSource().token;
		await dropController.handleDrop?.(target, new vscode.DataTransfer(), token);
		const emptyTransfer = new vscode.DataTransfer();
		emptyTransfer.set(SIDEBAR_NOTE_DND_MIME, new vscode.DataTransferItem('[]'));
		await dropController.handleDrop?.(target, emptyTransfer, token);
		assert.strictEqual(moveExecutor.called, false);
	});

	test('ignores drop when payload is malformed or contains only invalid URIs', async () => {
		const moveExecutor = sinon.stub().resolves();
		const dropController = createDestinationDropController({
			context: fakeContext(), getDestinationKey: extractDestinationKey, moveExecutor
		});
		const target = createDestinationTarget('Inbox');
		const token = new vscode.CancellationTokenSource().token;
		const badTransfer = new vscode.DataTransfer();
		badTransfer.set(SIDEBAR_NOTE_DND_MIME, new vscode.DataTransferItem('{bad-json'));
		await dropController.handleDrop?.(target, badTransfer, token);
		const invalidTransfer = new vscode.DataTransfer();
		invalidTransfer.set(SIDEBAR_NOTE_DND_MIME, new vscode.DataTransferItem('["untitled:Untitled-1"]'));
		await dropController.handleDrop?.(target, invalidTransfer, token);
		assert.strictEqual(moveExecutor.called, false);
	});
});
