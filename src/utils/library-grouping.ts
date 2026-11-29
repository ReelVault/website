import type { CatalogGroup } from "@reelvault/sdk";

export interface LibraryGroupSection<T> extends CatalogGroup {
	/** Rows already loaded from the server for this group; a page may cut it in half. */
	items: T[];
}

/**
 * The server orders a paged catalog by group and sends whole-result counts in
 * `groups`. Segments follow that order and those counts; this never derives a
 * group from a row in the browser. Groups with no loaded rows yet are omitted
 * until paging reaches them.
 */
export function libraryGroupSections<T>(groups: readonly CatalogGroup[] | undefined, items: readonly T[]): Array<LibraryGroupSection<T>> {
	if (!groups || groups.length === 0) return [];

	const sections: Array<LibraryGroupSection<T>> = [];
	let cursor = 0;
	for (const group of groups) {
		if (cursor >= items.length) break;
		if (group.count <= 0) continue;

		const end = Math.min(cursor + group.count, items.length);
		sections.push({ ...group, items: items.slice(cursor, end) });
		cursor = end;
	}

	return sections;
}
