import type { Page } from "@reelvault/sdk/common";
import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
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

export type DiscoverTypeFilter = "any" | "movie" | "episode";

export interface UpcomingParams {
	from?: string | undefined;
	to?: string | undefined;
	libraryId?: string | undefined;
	type?: DiscoverTypeFilter | undefined;
	page?: number | undefined;
	limit?: number | undefined;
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

/** This endpoint has no SDK client method yet; the transport and envelope come from the SDK. */
class DiscoverResource extends BaseResource {
	upcoming(params: UpcomingParams): Promise<Page<DiscoverCard>> {
		return this._get<Page<DiscoverCard>>("/discover/upcoming", { query: upcomingQuery(params), skipCache: true });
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
};
