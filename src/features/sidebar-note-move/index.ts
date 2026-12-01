import * as vscode from 'vscode';
import { moveCore, MoveOptions } from '../../moveCore';
import {
	isValidFileUriString,
	parseSidebarNotePayload,
	serializeSidebarNotePayload
} from './internal/dndPayload';
import { resolveSidebarDragTargetUris, SidebarSelectableItem } from './internal/resolveMoveTargets';

export const SIDEBAR_NOTE_DND_MIME = 'application/vnd.code.tree.vsmemosidebarview';

export interface SidebarNoteTarget {
	readonly uri: vscode.Uri;
}

export interface DestinationDropControllerOptions {
	readonly context: vscode.ExtensionContext;
	readonly getDestinationKey: (target: unknown) => string | undefined;
	readonly moveExecutor?: (options: MoveOptions) => Promise<void>;
}

function isSidebarNoteTarget(item: unknown): item is SidebarNoteTarget {
	if (typeof item !== 'object' || item === null || !('uri' in item)) {
		return false;
	}
	const uri = (item as { uri?: unknown }).uri;
	return (
		typeof uri === 'object' &&
		uri !== null &&
		'scheme' in uri &&
		typeof (uri as { scheme?: unknown }).scheme === 'string' &&
		'toString' in uri &&
		typeof (uri as { toString?: unknown }).toString === 'function'
	);
}

function toSelectableItem(item: unknown): SidebarSelectableItem<vscode.Uri> | undefined {
	return isSidebarNoteTarget(item) ? { uri: item.uri } : undefined;
}

function isFileNoteUri(uri: vscode.Uri): boolean {
	return uri.scheme === 'file' && isValidFileUriString(uri.toString());
}

/**
 * Resolves unique `file:` note URIs from dragged sidebar tree items.
 */
export function resolveSidebarNoteUris(items?: readonly unknown[]): vscode.Uri[] {
	const normalized = items?.map(toSelectableItem);
	return resolveSidebarDragTargetUris(normalized, uri => uri.toString(), isFileNoteUri);
}

/**
 * Serializes note URIs to the Drag & Drop JSON payload string.
 */
export function serializeSidebarNoteUris(uris: readonly vscode.Uri[]): string {
	const uriStrings = uris.filter(isFileNoteUri).map(uri => uri.toString());
	return serializeSidebarNotePayload(uriStrings);
}

/**
 * Parses and validates a Drag & Drop JSON payload string into `file:` URIs.
 */
export function parseSidebarNoteUris(raw: string): vscode.Uri[] {
	return parseSidebarNotePayload(raw).map(uriString => vscode.Uri.parse(uriString));
}

/**
 * Creates the Drag controller for `vsmemoSidebarView`.
 */
export function createSidebarNoteDragController(): vscode.TreeDragAndDropController<vscode.TreeItem> {
	return {
		dragMimeTypes: [SIDEBAR_NOTE_DND_MIME],
		dropMimeTypes: [],
		handleDrag(
			source: readonly vscode.TreeItem[],
			dataTransfer: vscode.DataTransfer,
			token?: vscode.CancellationToken
		): void {
			if (token?.isCancellationRequested) {
				return;
			}
			const uris = resolveSidebarNoteUris(source);
			if (uris.length === 0) {
				return;
			}
			const payload = serializeSidebarNoteUris(uris);
			dataTransfer.set(SIDEBAR_NOTE_DND_MIME, new vscode.DataTransferItem(payload));
		}
	};
}

/**
 * Creates the Drop controller for `vsmemoDestinationView`.
 */
export function createDestinationDropController(
	options: DestinationDropControllerOptions
): vscode.TreeDragAndDropController<vscode.TreeItem> {
	return {
		dragMimeTypes: [],
		dropMimeTypes: [SIDEBAR_NOTE_DND_MIME],
		async handleDrop(
			target: vscode.TreeItem | undefined,
			dataTransfer: vscode.DataTransfer,
			token?: vscode.CancellationToken
		): Promise<void> {
			if (token?.isCancellationRequested) {
				return;
			}
			const fixedDestinationKey = options.getDestinationKey(target);
			if (!fixedDestinationKey) {
				return;
			}
			const transferItem = dataTransfer.get(SIDEBAR_NOTE_DND_MIME);
			if (!transferItem) {
				return;
			}
			const rawPayload = await transferItem.asString();
			if (token?.isCancellationRequested) {
				return;
			}
			const uris = parseSidebarNoteUris(rawPayload);
			if (uris.length === 0) {
				return;
			}
			const executeMove = options.moveExecutor ?? moveCore;
			await executeMove({
				context: options.context,
				selectedUri: uris[0],
				allSelectedUris: uris,
				fixedDestinationKey
			});
		}
	};
}
