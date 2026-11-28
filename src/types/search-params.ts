// zod-free on purpose: route modules are part of the eager startup graph, so a
// top-level zod import here would put the whole zod/mini chunk into first
// paint. These validators mirror the previous z.compile(z.object(...)) output —
// string values pass through, anything else drops (the router then omits them).
export interface RedirectSearch {
	redirect?: string;
}

export function redirectSearchValidator(search: Record<string, unknown>): RedirectSearch {
	return typeof search.redirect === "string" ? { redirect: search.redirect } : {};
}

export interface SearchPageSearch {
	q?: string;
}

/** Keeps only a non-empty string `q` — anything else falls back to an empty search page. */
export function searchPageSearchValidator(search: Record<string, unknown>): SearchPageSearch {
	return typeof search.q === "string" && search.q.trim() !== "" ? { q: search.q } : {};
}

/** Watchlist tabs and sorts: `all` and `added` are the defaults and are omitted from the URL. */
export const WATCHLIST_TYPES = ["movie", "tv_show"] as const;
export const WATCHLIST_SORTS = ["added", "updated", "title", "year", "releaseDate"] as const;
export type WatchlistSort = (typeof WATCHLIST_SORTS)[number];

const WATCHLIST_SORT_SET: ReadonlySet<string> = new Set(WATCHLIST_SORTS);

export function isWatchlistSort(value: unknown): value is WatchlistSort {
	return typeof value === "string" && WATCHLIST_SORT_SET.has(value);
}

export interface WatchlistPageSearch {
	q?: string;
	type?: (typeof WATCHLIST_TYPES)[number];
	sort?: WatchlistSort;
	page?: number;
}

/**
 * URL search serialization without JSON quoting. The router default
 * (`stringifySearchWith(JSON.stringify, JSON.parse)`) encodes string values as
 * `?yearFrom="1901"`, which is valid but noisy. Values round-trip as plain
 * strings here; booleans are the only coerced scalar (`collection=false`), so
 * route validators that read strings keep working unchanged.
 */
export function parseSearchParams(searchStr: string): Record<string, unknown> {
	const params = new URLSearchParams(searchStr);
	const result: Record<string, unknown> = {};
	for (const [key, value] of params) {
		const decoded = decodeJsonQuotedString(value);
		const existing = result[key];
		if (existing === undefined) {
			result[key] = decoded;
		} else if (Array.isArray(existing)) {
			existing.push(decoded);
		} else {
			result[key] = [existing, decoded];
		}
	}

	return result;
}

export function stringifySearchParams(search: Record<string, unknown>): string {
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(search)) {
		if (value === undefined || value === null || value === "") continue;

		if (Array.isArray(value)) {
			for (const item of value) params.append(key, stringifySearchValue(item));
		} else {
			params.set(key, stringifySearchValue(value));
		}
	}

	const query = params.toString();

	return query ? `?${query}` : "";
}

function stringifySearchValue(value: unknown): string {
	if (typeof value === "object") return JSON.stringify(value);

	if (typeof value === "string") return value;

	if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") return String(value);

	if (typeof value === "symbol") return value.toString();

	return "";
}

/**
 * Booleans as strings for route validators. `Boolean("false")` is `true`, so
 * coerce the two canonical spellings explicitly before falling back.
 */
export function coerceSearchBoolean(value: unknown): boolean | undefined {
	if (value === undefined) return undefined;

	if (typeof value === "boolean") return value;

	if (typeof value === "string") return value !== "false" && value !== "0" && value !== "";

	return Boolean(value);
}

export const ADMIN_METADATA_MIN_MATCH_SCORES = [0.5, 0.7, 0.9] as const;

/** Whole years from 1 to 9999; anything else (empty input, text, fractions) is no filter. */
export function parseMetadataYear(value: unknown): number | undefined {
	if (typeof value !== "number" && typeof value !== "string") return undefined;

	const year = Number(value);

	return Number.isInteger(year) && year >= 1 && year <= 9999 ? year : undefined;
}

export function parseMetadataMinMatchScore(value: unknown): (typeof ADMIN_METADATA_MIN_MATCH_SCORES)[number] | undefined {
	return ADMIN_METADATA_MIN_MATCH_SCORES.find((score) => String(score) === String(value));
}

const STARTS_WITH_PATTERN = /^[A-Z#]$/;

/** First-letter browse: `A`–`Z`, or `#` for titles that start with anything else. */
export function parseMetadataStartsWith(value: unknown): string | undefined {
	return typeof value === "string" && STARTS_WITH_PATTERN.test(value) ? value : undefined;
}

/** Reads back values written by the previous JSON-quoting serializer. */
function decodeJsonQuotedString(raw: string): string {
	if (raw.length >= 2 && raw.startsWith('"') && raw.endsWith('"')) {
		try {
			const parsed: unknown = JSON.parse(raw);
			if (typeof parsed === "string") return parsed;
		} catch {
			// Not JSON after all — keep the raw value.
		}
	}

	return raw;
}
