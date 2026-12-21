// zod-free on purpose: route modules are part of the eager startup graph, so a
// top-level zod import here would put the whole zod/mini chunk into first
// paint. These validators mirror the previous z.compile(z.object(...)) output —
// string values pass through, anything else drops (the router then omits them).
import type { DownloadsListQuery } from "@reelvault/sdk/client";
import { DOWNLOAD_STATUSES } from "@reelvault/sdk/common/downloads.constants";

import { safeInternalPath } from "@/utils/safe-link";

export interface RedirectSearch {
	redirect?: string;
}

/**
 * Only a root-relative app path survives: the login/profiles screens feed this
 * value to the router after sign-in, so an absolute or protocol-relative URL
 * here would be an open redirect. Anything else drops to the default landing.
 */
export function redirectSearchValidator(search: Record<string, unknown>): RedirectSearch {
	const redirect = typeof search.redirect === "string" ? safeInternalPath(search.redirect) : undefined;

	return redirect === undefined ? {} : { redirect };
}

export interface LoginSearch extends RedirectSearch {
	/** Only an expired session sends a translated notice to the login screen. */
	reason?: "session_expired";
}

export function loginSearchValidator(search: Record<string, unknown>): LoginSearch {
	const redirect = redirectSearchValidator(search);

	return search.reason === "session_expired" ? { ...redirect, reason: "session_expired" } : redirect;
}

/** Artwork kinds a metadata title can pick from on the artwork page. */
export const ARTWORK_PAGE_TYPES = ["poster", "backdrop"] as const;
export type ArtworkPageType = (typeof ARTWORK_PAGE_TYPES)[number];

export interface ArtworkPageSearch {
	/** Preselected tab; the slot the user clicked decides it, and the page falls back to posters without it. */
	type?: ArtworkPageType;
}

export function artworkPageSearchValidator(search: Record<string, unknown>): ArtworkPageSearch {
	const type = ARTWORK_PAGE_TYPES.find((candidate) => candidate === search.type);

	return type === undefined ? {} : { type };
}

/** Result kinds offered by the search page filter (`episode` is returned but not filterable here). */
export const SEARCH_FILTER_TYPES = ["movie", "tv_show", "person", "collection", "genre", "company"] as const;

const SEARCH_FILTER_TYPE_SET: ReadonlySet<string> = new Set(SEARCH_FILTER_TYPES);

export interface SearchPageSearch {
	q?: string;
	/** Comma-separated result kinds; a single kind is the common case. */
	types?: string;
	page?: number;
}

/** Accepts both `types=movie` and `types=movie,tv_show` (or repeated keys) and drops unknown kinds. */
export function parseSearchTypes(value: unknown): string | undefined {
	let raw: string[] = [];
	if (Array.isArray(value)) {
		raw = value.flatMap((item) => (typeof item === "string" ? item.split(",") : []));
	} else if (typeof value === "string") {
		raw = value.split(",");
	}

	const types: string[] = [];
	const seen = new Set<string>();
	for (const candidate of raw) {
		const type = candidate.trim();
		if (SEARCH_FILTER_TYPE_SET.has(type) && !seen.has(type)) {
			seen.add(type);
			types.push(type);
		}
	}

	return types.length > 0 ? types.join(",") : undefined;
}

/**
 * The server refuses a computed row offset above this many rows (10,000 by
 * default server-side; the SDK declares no value for the ceiling). The largest
 * page whose offset stays inside it is `floor(MAX_OFFSET_ROWS / pageSize) + 1`
 * — page 201 at 50 rows a page, 501 at 20 — so callers pass the largest page
 * size their validator serves.
 */
export const MAX_OFFSET_ROWS = 10_000;

/** Whole pages from 1 up to the offset ceiling for `pageSize` rows; `1` is the default and stays out of the URL. */
export function parsePageParam(value: unknown, options: { pageSize: number }): number | undefined {
	if (typeof value !== "number" && typeof value !== "string") return undefined;

	const page = Number(value);
	const maxPage = Math.floor(MAX_OFFSET_ROWS / options.pageSize) + 1;

	return Number.isInteger(page) && page >= 1 && page <= maxPage && value !== "" && page !== 1 ? page : undefined;
}

/**
 * Page size the search page reads per view (`SEARCH_PAGE_LIMIT` in
 * `search-request.ts`); the page ceiling must be derived from it, or legal
 * deep pages (202–417) would be dropped as if past the offset ceiling.
 */
const SEARCH_PAGE_SIZE = 24;

/** Page size the curation list reads per view. */
const CURATION_PAGE_SIZE = 50;

/** Keeps only a non-empty `q`, known `types` and a valid `page` — invalid values fall back to an empty search page. */
export function searchPageSearchValidator(search: Record<string, unknown>): SearchPageSearch {
	const q = typeof search.q === "string" && search.q.trim() !== "" ? search.q : undefined;
	const types = parseSearchTypes(search.types);
	const page = parsePageParam(search.page, { pageSize: SEARCH_PAGE_SIZE });

	return { ...(q === undefined ? {} : { q }), ...(types === undefined ? {} : { types }), ...(page === undefined ? {} : { page }) };
}

/** Page size the media-files page reads from the server. */
export const MEDIA_FILES_PAGE_SIZE = 100;

export interface MediaFilesPageSearch {
	/** Narrows the page to one episode's files. */
	episode?: string;
	/** Episode heading shown on the files page. */
	label?: string;
	q?: string;
	page?: number;
}

/** Keeps the episode scope, a non-empty query and a whole page inside the server offset ceiling. */
export function mediaFilesPageSearchValidator(search: Record<string, unknown>): MediaFilesPageSearch {
	const episode = typeof search.episode === "string" && search.episode !== "" ? search.episode : undefined;
	const label = typeof search.label === "string" && search.label.trim() !== "" ? search.label : undefined;
	const q = typeof search.q === "string" && search.q.trim() !== "" ? search.q : undefined;
	const page = parsePageParam(search.page, { pageSize: MEDIA_FILES_PAGE_SIZE });

	return {
		...(episode === undefined ? {} : { episode }),
		...(label === undefined ? {} : { label }),
		...(q === undefined ? {} : { q }),
		...(page === undefined ? {} : { page }),
	};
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

/** Collections sorts: `name-asc` is the default and is omitted from the URL. */
export const COLLECTION_SORTS = ["name-asc", "name-desc", "newest"] as const;
export type CollectionSort = (typeof COLLECTION_SORTS)[number];

const COLLECTION_SORT_SET: ReadonlySet<string> = new Set(COLLECTION_SORTS);

export function isCollectionSort(value: unknown): value is CollectionSort {
	return typeof value === "string" && COLLECTION_SORT_SET.has(value);
}

/** Title-count filter options; "all" is the absence of the param. */
export const COLLECTION_MIN_ITEMS = [2, 3, 4] as const;
export type CollectionMinItems = (typeof COLLECTION_MIN_ITEMS)[number];

export interface CollectionsPageSearch {
	q?: string;
	sort?: CollectionSort;
	minItems?: CollectionMinItems;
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

	// A string that already looks JSON-quoted would be decoded on the way back,
	// so encode it once more: `"matrix"` must survive as `"matrix"`, not `matrix`.
	if (typeof value === "string") return value.startsWith('"') && value.endsWith('"') ? JSON.stringify(value) : value;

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

export const CURATION_STATUSES = ["active", "ignored", "all"] as const;
export const CURATION_SOURCES = ["scan", "audit", "decode"] as const;
export const CURATION_REASONS = [
	"recognition_failed",
	"type_mismatch",
	"no_metadata_match",
	"probe_failed",
	"suspect_match",
	"decode_errors",
] as const;

export type CurationStatusFilter = (typeof CURATION_STATUSES)[number];
export type CurationSourceFilter = (typeof CURATION_SOURCES)[number];
export type CurationReasonFilter = (typeof CURATION_REASONS)[number];

export interface CurationPageSearch {
	q?: string;
	libraryId?: string;
	status?: CurationStatusFilter;
	source?: CurationSourceFilter;
	reason?: CurationReasonFilter;
	blocked?: boolean;
	page?: number;
}

export function pickCurationValue<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
	return typeof value === "string" ? allowed.find((candidate) => candidate === value) : undefined;
}

/** Curation filters are strings in the URL; invalid values drop so the server keeps its defaults. */
export function curationSearchValidator(search: Record<string, unknown>): CurationPageSearch {
	const q = typeof search.q === "string" && search.q.trim() !== "" ? search.q : undefined;
	const libraryId = typeof search.libraryId === "string" && search.libraryId !== "" ? search.libraryId : undefined;
	const status = pickCurationValue(search.status, CURATION_STATUSES);
	const source = pickCurationValue(search.source, CURATION_SOURCES);
	const reason = pickCurationValue(search.reason, CURATION_REASONS);
	let blocked: boolean | undefined;
	if (search.blocked === "true" || search.blocked === true) blocked = true;
	else if (search.blocked === "false" || search.blocked === false) blocked = false;
	const page = parsePageParam(search.page, { pageSize: CURATION_PAGE_SIZE });

	return {
		...(q === undefined ? {} : { q }),
		...(libraryId === undefined ? {} : { libraryId }),
		...(status === undefined ? {} : { status }),
		...(source === undefined ? {} : { source }),
		...(reason === undefined ? {} : { reason }),
		...(blocked === undefined ? {} : { blocked }),
		...(page === undefined ? {} : { page }),
	};
}

/** Downloads manager filters; `all` is the absence of the param and each list mirrors the SDK query union. */
const DOWNLOADS_TYPES = ["movie", "series"] as const satisfies ReadonlyArray<NonNullable<DownloadsListQuery["type"]>>;
const DOWNLOADS_SORT_FIELDS = ["createdAt", "title", "size", "status", "fileName"] as const satisfies ReadonlyArray<
	NonNullable<DownloadsListQuery["sortBy"]>
>;
const DOWNLOADS_SORT_ORDERS = ["asc", "desc"] as const satisfies ReadonlyArray<NonNullable<DownloadsListQuery["sortOrder"]>>;

/** The downloads manager's default view; the URL omits it. */
export const DOWNLOADS_DEFAULT_SORT_BY = "createdAt" as const;
export const DOWNLOADS_DEFAULT_SORT_ORDER = "desc" as const;

/** Rows the downloads manager reads per page; `defaultDownloadsListParams.limit` uses it. */
export const DOWNLOADS_PAGE_SIZE = 25;

export interface DownloadsPageSearch {
	q?: string;
	status?: (typeof DOWNLOAD_STATUSES)[number];
	type?: (typeof DOWNLOADS_TYPES)[number];
	sortBy?: (typeof DOWNLOADS_SORT_FIELDS)[number];
	sortOrder?: (typeof DOWNLOADS_SORT_ORDERS)[number];
	page?: number;
}

/**
 * Query-string state of the downloads manager. Unknown values fall back to the
 * defaults (all statuses and types, newest first, first page), so a stale or
 * hand-edited URL stays usable.
 */
export function downloadsPageSearchValidator(search: Record<string, unknown>): DownloadsPageSearch {
	const status = pickCurationValue(search.status, DOWNLOAD_STATUSES);
	const type = pickCurationValue(search.type, DOWNLOADS_TYPES);
	const sortBy = pickCurationValue(search.sortBy, DOWNLOADS_SORT_FIELDS);
	const sortOrder = pickCurationValue(search.sortOrder, DOWNLOADS_SORT_ORDERS);
	const page = parsePageParam(search.page, { pageSize: DOWNLOADS_PAGE_SIZE });

	return {
		...(typeof search.q === "string" && search.q.trim() !== "" ? { q: search.q } : {}),
		...(status === undefined ? {} : { status }),
		...(type === undefined ? {} : { type }),
		...(sortBy === undefined ? {} : { sortBy }),
		...(sortOrder === undefined ? {} : { sortOrder }),
		...(page === undefined ? {} : { page }),
	};
}

/** The downloads list request a URL expresses; the route loader prefetches exactly what the page reads. */
export function downloadsListParamsFromSearch(search: DownloadsPageSearch) {
	return {
		page: search.page ?? 1,
		limit: DOWNLOADS_PAGE_SIZE,
		...(search.status === undefined ? {} : { status: search.status }),
		...(search.type === undefined ? {} : { type: search.type }),
		sortBy: search.sortBy ?? DOWNLOADS_DEFAULT_SORT_BY,
		sortOrder: search.sortOrder ?? DOWNLOADS_DEFAULT_SORT_ORDER,
		...(search.q === undefined ? {} : { q: search.q }),
	};
}

/** A list request as the controls hold it: concrete filters plus the `all` sentinels. */
type DownloadsListParamsInput = Omit<DownloadsPageSearch, "status" | "type"> & {
	status?: DownloadsPageSearch["status"] | "all";
	type?: DownloadsPageSearch["type"] | "all";
	page?: number;
	limit?: number;
};

/**
 * Canonical URL form of a downloads view: the `all` sentinels, the default sort
 * and the first page stay out of the address. Unknown values drop like the
 * validator drops them.
 */
export function downloadsSearchFromListParams(params: DownloadsListParamsInput): DownloadsPageSearch {
	const status = pickCurationValue(params.status, DOWNLOAD_STATUSES);
	const type = pickCurationValue(params.type, DOWNLOADS_TYPES);
	const sortBy = pickCurationValue(params.sortBy, DOWNLOADS_SORT_FIELDS);
	const sortOrder = pickCurationValue(params.sortOrder, DOWNLOADS_SORT_ORDERS);

	return {
		...(params.q !== undefined && params.q.trim() !== "" ? { q: params.q } : {}),
		...(status === undefined ? {} : { status }),
		...(type === undefined ? {} : { type }),
		...(sortBy === undefined || sortBy === DOWNLOADS_DEFAULT_SORT_BY ? {} : { sortBy }),
		...(sortOrder === undefined || sortOrder === DOWNLOADS_DEFAULT_SORT_ORDER ? {} : { sortOrder }),
		...(params.page === undefined || params.page <= 1 ? {} : { page: params.page }),
	};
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
