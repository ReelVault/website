import type { MetadataType, MetadataWithRelation, RequireFields } from "@reelvault/sdk";
import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import type { OptionalNewContentFields } from "@/utils/new-content-badge";
import { apiFetcher, getReelVaultApiUrl } from "./client";
import type { metadataCardFields } from "./utils/fields";

/** The SDK has no client method for the server-owned ranking yet; the transport is shared. */
export type Top10Window = "week" | "month";

export const TOP10_LIMIT = 10;

export interface Top10Params {
	window: Top10Window;
	/** Omitted by the row so the server ranks movies and shows together. */
	type?: MetadataType | undefined;
	limit?: number | undefined;
}

/** The same card projection Discover uses, plus the optional new-content fields. */
export type Top10CardMetadata = RequireFields<MetadataWithRelation, typeof metadataCardFields> & OptionalNewContentFields;

export interface Top10Item {
	rank: number;
	plays: number;
	metadata: Top10CardMetadata;
}

export interface Top10Response {
	window: Top10Window;
	since: string;
	generatedAt: string;
	items: Top10Item[];
}

export function isTop10Window(value: unknown): value is Top10Window {
	return value === "week" || value === "month";
}

/** Only send parameters the server accepts; the window is always explicit. */
export function top10Query(params: Top10Params): Record<string, string | number> {
	const query: Record<string, string | number> = { window: params.window };
	if (params.type !== undefined) query.type = params.type;
	if (params.limit !== undefined) query.limit = params.limit;

	return query;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCounter(value: unknown, min: number): value is number {
	return typeof value === "number" && Number.isInteger(value) && value >= min;
}

function isCardMetadata(value: unknown): value is Top10CardMetadata {
	if (!isRecord(value)) return false;

	return (
		typeof value.id === "string" &&
		typeof value.title === "string" &&
		(value.type === "movie" || value.type === "tv_show") &&
		typeof value.releaseDate === "string" &&
		isRecord(value.rating) &&
		typeof value.rating.avgScore === "number" &&
		Array.isArray(value.genres) &&
		Array.isArray(value.images)
	);
}

/**
 * The endpoint is newer than the SDK, so the wire shape is checked at the boundary.
 * A malformed payload fails the query instead of reaching a card with missing fields.
 * Item order is kept exactly as the server sent it — the client never re-ranks.
 */
export function parseTop10Response(value: unknown): Top10Response {
	if (
		!(isRecord(value) && isTop10Window(value.window)) ||
		typeof value.since !== "string" ||
		typeof value.generatedAt !== "string" ||
		!Array.isArray(value.items)
	) {
		throw new Error("Invalid Top 10 response");
	}

	const items = value.items.map((item: unknown): Top10Item => {
		if (!(isRecord(item) && isCounter(item.rank, 1) && isCounter(item.plays, 0) && isCardMetadata(item.metadata))) {
			throw new Error("Invalid Top 10 item");
		}

		return { rank: item.rank, plays: item.plays, metadata: item.metadata };
	});

	return { window: value.window, since: value.since, generatedAt: value.generatedAt, items };
}

class Top10Resource extends BaseResource {
	get(params: Top10Params): Promise<Top10Response> {
		return this._get<unknown>("/discover/top10", { query: top10Query(params), skipCache: true }).then(parseTop10Response);
	}
}

const config: ResourceConfig = {
	baseUrl: () => getReelVaultApiUrl(),
	credentials: "include",
	fetcher: apiFetcher,
	maxRetries: 1,
	defaultHeaders: {},
	requestInterceptors: [],
	responseInterceptors: [],
	enableRetry: true,
	timeout: 30_000,
};

const resource = new Top10Resource(config);

export const top10Api = {
	get: (params: Top10Params) => resource.get(params),
};
