import { BaseResource, type ResourceConfig } from "@reelvault/sdk/client";
import { apiFetcher, getReelVaultApiUrl } from "./client";

/** The manual merge/split endpoints are not SDK resources yet; these mirror the server schemas. */
export type MergeConflictKind =
	| "episode_numbering"
	| "external_id"
	| "provider_link"
	| "collection"
	| "provider_rating"
	| "watchlist"
	| "user_rating";

export interface MergeConflict {
	sourceId: string;
	kind: MergeConflictKind;
	detail: string;
	resolution: "reject" | "target_wins";
}

export interface MergeCounts {
	sourcesProcessed: number;
	sourcesDeleted: number;
	mediaFilesMoved: number;
	seasonsTransferred: number;
	episodesTransferred: number;
	episodesDeduplicated: number;
	externalIdsMoved: number;
	externalIdsSkipped: number;
	providerLinksMoved: number;
	providerLinksSkipped: number;
	collectionsMoved: number;
	collectionsSkipped: number;
	providerRatingsMoved: number;
	providerRatingsSkipped: number;
	watchlistMoved: number;
	watchlistSkipped: number;
	userRatingsMoved: number;
	userRatingsSkipped: number;
	progressMoved: number;
	historyMoved: number;
}

export interface MergeBody {
	sourceIds: string[];
}

export interface MergePreview {
	dryRun: true;
	targetId: string;
	targetTitle: string;
	sourceIds: string[];
	summary: string;
	counts: MergeCounts;
	conflicts: MergeConflict[];
}

export interface MergeResult {
	applied: true;
	targetId: string;
	sourceIds: string[];
	summary: string;
	counts: MergeCounts;
	conflicts: MergeConflict[];
}

export type SplitMode = "library" | "folder";

export interface SplitBody {
	mode: SplitMode;
	pathPrefix?: string | undefined;
}

export interface SplitGroup {
	key: string;
	label: string;
	grouping: "library" | "provider" | "folder";
	title: string;
	fileIds: string[];
	providerIds: Record<string, string>;
	keepsOriginal: boolean;
}

export type SplitConflictKind = "shared_season" | "title_suffixed";

export interface SplitConflict {
	groupKey: string;
	kind: SplitConflictKind;
	detail: string;
	resolution: "kept_on_original" | "suffixed";
}

export interface SplitCounts {
	groupsFound: number;
	groupsCreated: number;
	mediaFilesMoved: number;
	mediaFilesKept: number;
	seasonsMoved: number;
	episodesMoved: number;
	moviesCreated: number;
	collectionsCopied: number;
	providerRatingsCopied: number;
	watchlistCopied: number;
	userRatingsCopied: number;
	progressMoved: number;
	historyMoved: number;
	providerIdsCreated: number;
}

export interface SplitPreview {
	dryRun: true;
	metadataId: string;
	mode: SplitMode;
	summary: string;
	counts: SplitCounts;
	groups: SplitGroup[];
	conflicts: SplitConflict[];
}

export interface SplitResult {
	applied: true;
	metadataId: string;
	mode: SplitMode;
	summary: string;
	counts: SplitCounts;
	groups: SplitGroup[];
	newMetadataIds: string[];
	conflicts: SplitConflict[];
}

class AdminMergeSplitResource extends BaseResource {
	mergePreview(id: string, body: MergeBody): Promise<MergePreview> {
		return this._post<MergePreview>(`/admin/metadata/${encodeURIComponent(id)}/merge/preview`, { body: JSON.stringify(body) });
	}

	merge(id: string, body: MergeBody): Promise<MergeResult> {
		return this._post<MergeResult>(`/admin/metadata/${encodeURIComponent(id)}/merge`, { body: JSON.stringify(body) });
	}

	splitPreview(id: string, body: SplitBody): Promise<SplitPreview> {
		return this._post<SplitPreview>(`/admin/metadata/${encodeURIComponent(id)}/split/preview`, { body: JSON.stringify(body) });
	}

	split(id: string, body: SplitBody): Promise<SplitResult> {
		return this._post<SplitResult>(`/admin/metadata/${encodeURIComponent(id)}/split`, { body: JSON.stringify(body) });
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

const resource = new AdminMergeSplitResource(config);

export const adminMergeSplitApi = {
	mergePreview: (id: string, body: MergeBody) => resource.mergePreview(id, body),
	merge: (id: string, body: MergeBody) => resource.merge(id, body),
	splitPreview: (id: string, body: SplitBody) => resource.splitPreview(id, body),
	split: (id: string, body: SplitBody) => resource.split(id, body),
};
