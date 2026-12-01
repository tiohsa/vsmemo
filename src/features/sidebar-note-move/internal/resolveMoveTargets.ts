export interface SidebarSelectableItem<TUri> {
	readonly uri?: TUri;
}

/**
 * Resolves unique valid note URIs from dragged sidebar items,
 * filtering out non-note items such as group headers and preserving order.
 */
export function resolveSidebarDragTargetUris<TUri>(
	items: readonly (SidebarSelectableItem<TUri> | undefined)[] | undefined,
	getKey: (uri: TUri) => string,
	isValidUri: (uri: TUri) => boolean = () => true
): TUri[] {
	const uris = (items ?? [])
		.map(item => item?.uri)
		.filter((uri): uri is TUri => uri !== undefined && isValidUri(uri));

	return deduplicateUris(uris, getKey);
}

function deduplicateUris<TUri>(uris: readonly TUri[], getKey: (uri: TUri) => string): TUri[] {
	const seen = new Set<string>();
	const result: TUri[] = [];
	for (const uri of uris) {
		const key = getKey(uri);
		if (!seen.has(key)) {
			seen.add(key);
			result.push(uri);
		}
	}
	return result;
}
