import assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as sinon from 'sinon';
import * as vscode from 'vscode';
import { moveFilesToPresetFolder } from '../moveFilesToPresetFolder';

function createMockExtensionContext(): vscode.ExtensionContext {
	const workspaceStateData: Record<string, unknown> = {};
	return {
		subscriptions: [],
		workspaceState: {
			get: <T>(key: string, defaultValue?: T): T =>
				(key in workspaceStateData ? workspaceStateData[key] : defaultValue) as T,
			update: async (key: string, value: unknown) => {
				workspaceStateData[key] = value;
			},
			keys: () => Object.keys(workspaceStateData)
		},
		globalState: {
			get: <T>(_key: string, defaultValue?: T): T => defaultValue as T,
			update: async () => undefined,
			keys: () => [],
			setKeysForSync: () => undefined
		}
	} as unknown as vscode.ExtensionContext;
}

suite('E2E - Post-Move Explorer Synchronization', () => {
	let sandbox: sinon.SinonSandbox;
	let tempRoot: string;
	let inboxDir: string;
	let archiveDir: string;
	let note1Path: string;
	let note2Path: string;
	let archivedNote1Path: string;
	let explorerUpdateSpy: sinon.SinonSpy;
	let executeCommandSpy: sinon.SinonSpy;
	let focusMovedFileAfterMove: boolean;

	setup(async () => {
		sandbox = sinon.createSandbox();
		focusMovedFileAfterMove = false;
		tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vsmemo-e2e-'));
		inboxDir = path.join(tempRoot, 'notes', 'inbox');
		archiveDir = path.join(tempRoot, 'notes', 'archive');
		note1Path = path.join(inboxDir, 'note1.md');
		note2Path = path.join(inboxDir, 'note2.md');
		archivedNote1Path = path.join(archiveDir, 'note1.md');

		fs.mkdirSync(inboxDir, { recursive: true });
		fs.mkdirSync(archiveDir, { recursive: true });
		fs.writeFileSync(note1Path, '# Note 1\n', 'utf8');
		fs.writeFileSync(note2Path, '# Note 2\n', 'utf8');

		sandbox.stub(vscode.workspace, 'workspaceFolders').get(() => [
			{ uri: vscode.Uri.file(tempRoot), name: 'e2e-workspace', index: 0 }
		]);

		sandbox.stub(vscode.workspace.fs, 'stat').callsFake(async (uri: vscode.Uri) => {
			if (!fs.existsSync(uri.fsPath)) {
				throw vscode.FileSystemError.FileNotFound(uri);
			}
			const s = fs.statSync(uri.fsPath);
			return {
				type: s.isDirectory() ? vscode.FileType.Directory : vscode.FileType.File,
				ctime: s.ctimeMs,
				mtime: s.mtimeMs,
				size: s.size
			};
		});

		sandbox.stub(vscode.workspace.fs, 'rename').callsFake(async (source: vscode.Uri, target: vscode.Uri) => {
			fs.renameSync(source.fsPath, target.fsPath);
		});

		sandbox.stub(vscode.workspace.fs, 'createDirectory').callsFake(async (uri: vscode.Uri) => {
			fs.mkdirSync(uri.fsPath, { recursive: true });
		});

		sandbox.stub(vscode.workspace.fs, 'readDirectory').callsFake(async (uri: vscode.Uri) => {
			const entries = fs.readdirSync(uri.fsPath, { withFileTypes: true });
			return entries.map((entry): [string, vscode.FileType] => [
				entry.name,
				entry.isDirectory() ? vscode.FileType.Directory : vscode.FileType.File
			]);
		});

		explorerUpdateSpy = sandbox.spy(async () => undefined);

		sandbox.stub(vscode.workspace, 'getConfiguration').callsFake((section?: string) => {
			if (section === 'explorer') {
				return {
					get: <T>(key: string, defaultValue?: T): T => {
						if (key === 'autoReveal') {
							return true as unknown as T;
						}
						if (key === 'autoRevealExclude') {
							return {} as unknown as T;
						}
						return defaultValue as T;
					},
					has: () => true,
					inspect: () => undefined,
					update: explorerUpdateSpy
				} as unknown as vscode.WorkspaceConfiguration;
			}
			return {
				get: <T>(key: string, defaultValue?: T): T => {
					if (key === 'moveDestinations') {
						return { Archive: '${workspaceFolder}/notes/archive' } as unknown as T;
					}
					if (key === 'moveConfirmation.enabled') {
						return false as unknown as T;
					}
					if (key === 'focusMovedFileAfterMove') {
						return focusMovedFileAfterMove as unknown as T;
					}
					return defaultValue as T;
				},
				has: () => true,
				inspect: () => undefined,
				update: async () => undefined
			} as unknown as vscode.WorkspaceConfiguration;
		});

		const registeredCommands = await vscode.commands.getCommands(true);
		if (registeredCommands.includes('vsmemo.moveFilesToPresetFolder')) {
			executeCommandSpy = sandbox.spy(vscode.commands, 'executeCommand');
		} else {
			const mockContext = createMockExtensionContext();
			const stub = sandbox.stub(vscode.commands, 'executeCommand');
			stub.callsFake(async (command: string, ...args: unknown[]) => {
				if (command === 'vsmemo.moveFilesToPresetFolder') {
					return moveFilesToPresetFolder(
						mockContext,
						args[0] as vscode.Uri | undefined,
						args[1] as vscode.Uri[] | undefined
					);
				}
				return stub.wrappedMethod.call(vscode.commands, command, ...args);
			});
			executeCommandSpy = stub;
		}
		sandbox.stub(vscode.window, 'showQuickPick').resolves({
			label: 'Archive',
			description: '${workspaceFolder}/notes/archive'
		} as vscode.QuickPickItem);
	});

	teardown(async () => {
		await vscode.commands.executeCommand('workbench.action.closeAllEditors');
		sandbox.restore();
		fs.rmSync(tempRoot, { recursive: true, force: true });
	});

	test('Default (focusMovedFileAfterMove: false): moves file, reveals source folder once without mutating explorer settings, and allows opening other files', async () => {
		const note1Uri = vscode.Uri.file(note1Path);
		const note1Doc = await vscode.workspace.openTextDocument(note1Uri);
		await vscode.window.showTextDocument(note1Doc);

		await vscode.commands.executeCommand('vsmemo.moveFilesToPresetFolder', note1Uri);

		assert.deepStrictEqual(
			{ note1Exists: fs.existsSync(note1Path), archivedExists: fs.existsSync(archivedNote1Path) },
			{ note1Exists: false, archivedExists: true }
		);

		const revealCalls = executeCommandSpy.getCalls().filter(c => c.args[0] === 'revealInExplorer');
		assert.strictEqual(revealCalls.length, 1);
		assert.strictEqual((revealCalls[0].args[1] as vscode.Uri).fsPath, vscode.Uri.file(inboxDir).fsPath);
		assert.strictEqual(explorerUpdateSpy.called, false);

		const note2Editor = await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(note2Path)));
		const archivedEditor = await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(archivedNote1Path)));
		const revealCallsAfterOpen = executeCommandSpy.getCalls().filter(c => c.args[0] === 'revealInExplorer');
		assert.deepStrictEqual(
			{
				note2Active: vscode.window.activeTextEditor?.document.uri.fsPath ?? note2Editor.document.uri.fsPath,
				archivedActive: vscode.window.activeTextEditor?.document.uri.fsPath ?? archivedEditor.document.uri.fsPath,
				revealCountAfterOpen: revealCallsAfterOpen.length
			},
			{
				note2Active: note2Path,
				archivedActive: archivedNote1Path,
				revealCountAfterOpen: 1
			}
		);
	});

	test('Boundary (focusMovedFileAfterMove: true): moves file, skips revealInExplorer, and allows opening other files cleanly', async () => {
		focusMovedFileAfterMove = true;
		const note1Uri = vscode.Uri.file(note1Path);

		await vscode.commands.executeCommand('vsmemo.moveFilesToPresetFolder', note1Uri);

		assert.deepStrictEqual(
			{ note1Exists: fs.existsSync(note1Path), archivedExists: fs.existsSync(archivedNote1Path) },
			{ note1Exists: false, archivedExists: true }
		);
		const revealCalls = executeCommandSpy.getCalls().filter(c => c.args[0] === 'revealInExplorer');
		assert.strictEqual(revealCalls.length, 0);

		const note2Editor = await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(vscode.Uri.file(note2Path)));
		assert.strictEqual(vscode.window.activeTextEditor?.document.uri.fsPath ?? note2Editor.document.uri.fsPath, note2Path);
	});
});
