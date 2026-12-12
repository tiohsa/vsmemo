import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';

interface CommandContribution {
	command: string;
	category?: string;
	title: string;
	icon?: string;
}

interface CommandPaletteMenuEntry {
	command: string;
	title?: string;
}

interface ExplorerContextMenuEntry {
	command: string;
	when: string;
	group: string;
}

interface PackageManifest {
	contributes: {
		commands: CommandContribution[];
		menus: {
			commandPalette: CommandPaletteMenuEntry[];
			'explorer/context': ExplorerContextMenuEntry[];
		};
	};
}

const expectedCommandIds = [
	'vsmemo.createDateNote',
	'vsmemo.createTableAtPosition',
	'vsmemo.insertColumn',
	'vsmemo.insertRow',
	'vsmemo.convertSelectionToTable',
	'vsmemo.deleteColumn',
	'vsmemo.deleteRow',
	'vsmemo.formatTableAtCursor',
	'vsmemo.wrapCodeBlock',
	'vsmemo.insertTodayDate',
	'vsmemo.listMarkdownFilesInDir',
	'vsmemo.moveFilesToPresetFolder',
	'vsmemo.quickMoveCurrentFile',
	'vsmemo.archiveCurrentNote',
	'vsmemo.clearRecentDestinations',
	'vsmemo.configureMoveDestinationAutoRevealExclude',
];

/** Load and parse the repository package.json manifest from compiled test output. */
function loadPackageManifest(): PackageManifest {
	const manifestPath = path.resolve(__dirname, '../../package.json');
	return JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as PackageManifest;
}

suite('Package Manifest - Command Category Unification', () => {
	test('unifies all 16 commands under category "VSMemo" while preserving IDs', () => {
		const { commands } = loadPackageManifest().contributes;
		assert.deepStrictEqual(commands.map(cmd => cmd.command), expectedCommandIds);
		assert.deepStrictEqual(
			commands.map(cmd => cmd.category),
			expectedCommandIds.map(() => 'VSMemo'),
		);
	});

	test('removes manual "VSMemo: " title prefixes and prevents duplicate prefixes', () => {
		const { commands } = loadPackageManifest().contributes;
		const titleById = new Map(commands.map(cmd => [cmd.command, cmd.title]));
		assert.deepStrictEqual(
			[
				titleById.get('vsmemo.quickMoveCurrentFile'),
				titleById.get('vsmemo.archiveCurrentNote'),
				titleById.get('vsmemo.clearRecentDestinations'),
				titleById.get('vsmemo.configureMoveDestinationAutoRevealExclude'),
			],
			[
				'Quick Move Current File',
				'Archive Current Note',
				'Clear Recent Destinations',
				'Prevent Explorer Reveal for Move Destinations',
			],
		);
		assert.deepStrictEqual(
			commands.filter(cmd => /^vsmemo\s*:/i.test(cmd.title)),
			[],
		);
	});

	test('keeps only command references in menus.commandPalette matching contributes.commands', () => {
		const { commands, menus } = loadPackageManifest().contributes;
		assert.deepStrictEqual(
			menus.commandPalette.map(entry => Object.keys(entry)),
			commands.map(() => ['command']),
		);
		assert.deepStrictEqual(
			menus.commandPalette.map(entry => entry.command),
			commands.map(cmd => cmd.command),
		);
	});

	test('preserves explorer/context entries without "VSMemo:" prefixes in titles', () => {
		const { commands, menus } = loadPackageManifest().contributes;
		const titleById = new Map(commands.map(cmd => [cmd.command, cmd.title]));
		assert.deepStrictEqual(menus['explorer/context'], [
			{ command: 'vsmemo.createDateNote', when: 'explorerResourceIsFolder', group: 'navigation' },
			{ command: 'vsmemo.moveFilesToPresetFolder', when: 'explorerResourceIsFolder == false', group: 'navigation' },
		]);
		assert.strictEqual(titleById.get('vsmemo.createDateNote'), 'Create Date Note');
		assert.strictEqual(titleById.get('vsmemo.moveFilesToPresetFolder'), 'Move to Preset Folder');
	});
});
