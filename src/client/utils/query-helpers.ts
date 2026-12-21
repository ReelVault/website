import type { Page } from "@reelvault/sdk";

export function emptyPagination(limit: number) {
	return { total: 0, page: 1, limit, totalPages: 0 };
}

/** An empty filter means "no filter": the API must not receive `?q=`. */
export function emptyToUndefined(value: string | undefined): string | undefined {
	return value === "" ? undefined : value;
}

/**
 * Reads every offset page of a list the caller needs in full and merges them
 * into the single-page envelope shape consumers already read (`data` of all
 * pages, `total` of the first) — a `limit: 100` first page must never present
 * itself as the complete list. Pages are fetched sequentially from page 2 to
 * the first response's `totalPages`; a single-page (or empty) result returns
 * untouched.
 */
export async function fetchAllPages<T>(fetchPage: (page: number) => Promise<Page<T>>): Promise<Page<T>> {
	const first = await fetchPage(1);
	if (first.totalPages <= 1) return first;

	const data = [...first.data];
	const readRemainingPages = async (page: number): Promise<void> => {
		if (page > first.totalPages) return;

		const next = await fetchPage(page);
		data.push(...next.data);
		await readRemainingPages(page + 1);
	};
	await readRemainingPages(2);

	return { ...first, data, page: 1, limit: data.length, totalPages: data.length > 0 ? 1 : 0 };
}
