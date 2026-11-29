import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import type { Page } from "@reelvault/sdk/common";
import { apiFetcher, getReelVaultApiUrl } from "./client";

/** The card contract shared by the upcoming calendar and the random pick. */
export interface DiscoverCard {
	id: string;
	type: "movie" | "episode";
	title: string;
	subtitle: string | null;
	imagePath: string | null;
	year: number | null;
	airDate: string | null;
	seasonNumber: number | null;
	episodeNumber: number | null;
	absoluteNumber: number | null;
	available: boolean;
}

export interface DiscoverPick extends DiscoverCard {
	reason: "random" | "unwatched";
	source: "library";
}

export type DiscoverTypeFilter = "any" | "movie" | "episode";

export interface UpcomingParams {
	from?: string | undefined;
	to?: string | undefined;
	libraryId?: string | undefined;
	type?: DiscoverTypeFilter | undefined;
	page?: number | undefined;
	limit?: number | undefined;
}

export interface RandomPickParams {
	type?: DiscoverTypeFilter | undefined;
	unwatched?: boolean | undefined;
	libraryId?: string | undefined;
	genreId?: string | undefined;
}

/** Only the parameters the server accepts are sent; `any` is the server default. */
export function upcomingQuery(params: UpcomingParams): Record<string, string | number> {
	const query: Record<string, string | number> = {};

	if (params.from !== undefined) query.from = params.from;
	if (params.to !== undefined) query.to = params.to;
	if (params.libraryId !== undefined && params.libraryId !== "") query.libraryId = params.libraryId;
	if (params.type !== undefined && params.type !== "any") query.type = params.type;
	if (params.page !== undefined && params.page > 1) query.page = params.page;
	if (params.limit !== undefined) query.limit = params.limit;

	return query;
}

/** The random pick always asks for `unwatched=true` from the palette and the Discover button. */
export function randomPickQuery(params: RandomPickParams): Record<string, string | boolean> {
	const query: Record<string, string | boolean> = {};

	if (params.type !== undefined && params.type !== "any") query.type = params.type;
	if (params.unwatched !== undefined) query.unwatched = params.unwatched;
	if (params.libraryId !== undefined && params.libraryId !== "") query.libraryId = params.libraryId;
	if (params.genreId !== undefined && params.genreId !== "") query.genreId = params.genreId;

	return query;
}

/**
 * These two endpoints have no SDK client method yet. The transport and the page
 * envelope come from the SDK; only the thin resource bindings are local.
 */
class DiscoverResource extends BaseResource {
	upcoming(params: UpcomingParams): Promise<Page<DiscoverCard>> {
		return this._get<Page<DiscoverCard>>("/discover/upcoming", { query: upcomingQuery(params), skipCache: true });
	}

	random(params: RandomPickParams): Promise<DiscoverPick> {
		return this._get<DiscoverPick>("/discover/random", { query: randomPickQuery(params), skipCache: true });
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

const resource = new DiscoverResource(config);

export const discoverApi = {
	upcoming: (params: UpcomingParams) => resource.upcoming(params),
	random: (params: RandomPickParams) => resource.random(params),
};
