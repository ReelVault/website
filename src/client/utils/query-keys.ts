import type {
	CollectionSorting,
	ContinueWatchingSortBy,
	ContinueWatchingSortOrder,
	LibraryType,
	MediaFileSorting,
	MetadataSorting,
	MetadataType,
	SubtitleSorting,
	WorkerJobState,
	WorkerStatusFilter,
} from "@reelvault/sdk";
import type { Top10Window } from "@reelvault/sdk/client";

import type { UniversalSearchRequest } from "./search-request";

export const metadataKeys = {
	all: ["metadata"] as const,
	byId: (id: string) => [...metadataKeys.all, id] as const,
	details: (id: string) => [...metadataKeys.all, "details", id] as const,
	cast: (id: string) => [...metadataKeys.all, "cast", id] as const,
	statuses: () => [...metadataKeys.all, "filter-options", "statuses"] as const,
	related: (id: string) => [...metadataKeys.all, "related", id] as const,
	similarByActor: (id?: string) => [...metadataKeys.all, "similar_by_actor", id] as const,
	collection: (id?: string, sortBy?: NonNullable<MetadataSorting["sortBy"]>, sortOrder?: NonNullable<MetadataSorting["sortOrder"]>) =>
		[...metadataKeys.all, "collection", id, sortBy, sortOrder] as const,
	/** Every sort of one collection's order (prefix of `collectionOrder`). */
	collectionOrderAll: (collectionId: string) => [...metadataKeys.all, "collection-order", collectionId] as const,
	collectionOrder: (
		collectionId: string,
		sortBy?: NonNullable<MetadataSorting["sortBy"]>,
		sortOrder?: NonNullable<MetadataSorting["sortOrder"]>,
	) => [...metadataKeys.collectionOrderAll(collectionId), sortBy, sortOrder] as const,
	/** One server-filtered "watch again" page; the params are the endpoint contract. */
	watchAgain: (params: object) => [...metadataKeys.all, "watch-again", params] as const,
	person: (id: string) => [...metadataKeys.all, "person", id] as const,
	popular: (limit: number) => [...metadataKeys.all, "popular", limit] as const,
	recentlyAdded: (limit: number, type?: MetadataType) =>
		type ? ([...metadataKeys.all, "recently-added", limit, type] as const) : ([...metadataKeys.all, "recently-added", limit] as const),
	/** Poster-card fields of a fixed set of titles (search results), in the given order. */
	cards: (ids: readonly string[]) => [...metadataKeys.all, "cards", ids] as const,
	reassignSearch: (mediaType?: string, search?: string) => [...metadataKeys.all, "reassign-search", mediaType, search] as const,
	library: (libraryId: string, type: string, limit: number, filters: object) =>
		[...metadataKeys.all, "library", libraryId, type, limit, filters] as const,
	/** Server page total for the "new in 7 days" bell shortcut, scoped to one library and type. */
	newIn7DaysCount: (params: object) => [...metadataKeys.all, "new-in-7-days-count", params] as const,
	facets: (filters: object, facets: readonly string[]) => [...metadataKeys.all, "facets", { filters, facets }] as const,
	admin: (
		page: number,
		limit: number,
		title: string,
		hasMediaFiles?: boolean,
		lowConfidence?: boolean,
		missingTranslation?: boolean,
		type?: string,
		sort?: string,
		browse?: { yearFrom?: number; yearTo?: number; minMatchScore?: number; startsWith?: string; status?: string },
	) =>
		[
			...metadataKeys.all,
			"admin",
			{ page, limit, title, hasMediaFiles, lowConfidence, missingTranslation, type, sort, ...browse },
		] as const,
	adminAll: () => [...metadataKeys.all, "admin"] as const,
	mergeCandidates: (type: string, search?: string) => [...metadataKeys.all, "merge-candidates", type, search] as const,
	adminEditor: (id: string) => [...metadataKeys.all, "admin-edit", id] as const,
	imageOptions: (id: string, type: string) => [...metadataKeys.all, "image-options", id, type] as const,
	/** The minimal title context a player starts with (a different fields shape from `byId`). */
	player: (id: string) => [...metadataKeys.all, "player", id] as const,
};

export const searchKeys = {
	all: ["search"] as const,
	universal: <F extends string>(request: UniversalSearchRequest<F>) => [...searchKeys.all, "universal", request] as const,
};

export const adminSettingsKeys = {
	all: ["admin", "settings"] as const,
	list: () => [...adminSettingsKeys.all, "list"] as const,
	resetNotice: () => [...adminSettingsKeys.all, "reset-notice"] as const,
};

export const libraryKeys = {
	all: ["libraries"] as const,
	list: (type: LibraryType) => [...libraryKeys.all, type] as const,
	detail: (id: string) => [...libraryKeys.all, "detail", id] as const,
	catalog: () => [...libraryKeys.all, "catalog"] as const,
	ignoreAssets: (id: string) => [...libraryKeys.all, "ignored-assets", id] as const,
	scanProgress: () => [...libraryKeys.all, "scan-progress"] as const,
	admin: () => [...libraryKeys.all, "admin"] as const,
	health: () => [...libraryKeys.all, "health"] as const,
};

export const watchlistKeys = {
	all: ["watchlist"] as const,
	items: (params: { q?: string; type?: MetadataType; page: number; limit: number }) => [...watchlistKeys.all, "items", params] as const,
	itemsAll: () => [...watchlistKeys.all, "items"] as const,
};

export const playbackSessionKeys = {
	all: ["playback-sessions"] as const,
	mine: () => [...playbackSessionKeys.all, "mine"] as const,
	diagnostics: (sessionId: string) => [...playbackSessionKeys.all, sessionId, "diagnostics"] as const,
	transcodeProgress: (sessionId: string) => [...playbackSessionKeys.all, sessionId, "transcode-progress"] as const,
};

/** Shared root of every `me/*` slice; a profile switch drops the whole tree through this key. */
export const meKeys = {
	all: ["me"] as const,
};

export const mePlaybackKeys = {
	all: ["me", "playback"] as const,
	suggestions: (metadataId: string) => [...mePlaybackKeys.all, "suggestions", metadataId] as const,
	suggestionsAll: () => [...mePlaybackKeys.all, "suggestions"] as const,
	suggestionsBatch: (metadataIds: readonly string[]) => [...mePlaybackKeys.suggestionsAll(), "batch", metadataIds] as const,
	progress: (metadataId: string) => [...mePlaybackKeys.all, "progress", metadataId] as const,
	progressAll: () => [...mePlaybackKeys.all, "progress"] as const,
	/** The `include=fileProgress` shape the player reads once for its starting resume position. */
	fileProgress: (metadataId: string) => [...mePlaybackKeys.progressAll(), "file-progress", metadataId] as const,
	/**
	 * The one shared entry holding every mounted card's profile state (`Record<metadataId, MetadataState>`),
	 * fed by a single batched `GET /metadata?include=state` request. Nested under `progressAll` so every
	 * progress / mark-watched invalidation refreshes all card badges with that one refetch.
	 */
	titleStates: () => [...mePlaybackKeys.progressAll(), "title-state"] as const,
	/** No args keeps the prefix used by cross-domain invalidations; a sort pair is one endpoint shape. */
	continueWatching: (sortBy?: ContinueWatchingSortBy, sortOrder?: ContinueWatchingSortOrder) =>
		sortBy === undefined
			? ([...mePlaybackKeys.all, "continue-watching"] as const)
			: ([...mePlaybackKeys.all, "continue-watching", { sortBy, sortOrder: sortOrder ?? "desc" }] as const),
};

export const subtitleDelayKeys = {
	all: ["me", "subtitle-delay"] as const,
	file: (mediaFileId: string) => [...subtitleDelayKeys.all, "file", mediaFileId] as const,
	series: (metadataId: string) => [...subtitleDelayKeys.all, "series", metadataId] as const,
};

export const subtitleKeys = {
	all: ["subtitles"] as const,
	content: (subtitleId: string | undefined) => [...subtitleKeys.all, "content", subtitleId] as const,
	/** Every subtitle track of one media file (the player's background track list). */
	byMediaFile: (mediaFileId: string) => [...subtitleKeys.all, "media-file", mediaFileId] as const,
	adminAll: () => [...subtitleKeys.all, "admin"] as const,
	admin: (params: {
		page: number;
		limit: number;
		mediaFileId?: string;
		language?: string;
		sortBy?: NonNullable<SubtitleSorting["sortBy"]>;
		sortOrder?: NonNullable<SubtitleSorting["sortOrder"]>;
	}) => [...subtitleKeys.all, "admin", params] as const,
	adminDetail: (id: string) => [...subtitleKeys.all, "admin", id] as const,
	providers: () => [...subtitleKeys.all, "providers"] as const,
};

export const authKeys = {
	all: ["auth"] as const,
	me: () => [...authKeys.all, "me"] as const,
	sessions: () => [...authKeys.all, "sessions"] as const,
	backupCodesStatus: () => [...authKeys.all, "backup-codes-status"] as const,
};

/** One cache entry per viewer slice; the shell composes them, it never duplicates them in a second entry. */
export const viewerKeys = {
	all: ["viewer"] as const,
	server: () => [...viewerKeys.all, "server"] as const,
	setup: () => [...viewerKeys.all, "setup"] as const,
	announcement: () => [...viewerKeys.all, "announcement"] as const,
	permissions: () => [...viewerKeys.all, "permissions"] as const,
	navigation: () => [...viewerKeys.all, "navigation"] as const,
};

/** Server page of the active profile's ratings (`GET /me/ratings`). */
export const meRatingsKeys = {
	all: ["me", "ratings"] as const,
	list: (params: object) => [...meRatingsKeys.all, "list", params] as const,
};

export const notificationKeys = {
	all: ["notifications"] as const,
	list: (unreadOnly: boolean) => [...notificationKeys.all, "list", unreadOnly] as const,
	page: (params: object) => [...notificationKeys.all, "page", params] as const,
	types: () => [...notificationKeys.all, "types"] as const,
	unreadCount: () => [...notificationKeys.all, "unread-count"] as const,
};

export const genreKeys = {
	all: ["genres"] as const,
	list: () => [...genreKeys.all, "list"] as const,
	detail: (id: string) => [...genreKeys.all, "detail", id] as const,
	metadata: (id: string, params?: { page?: number; limit?: number }) =>
		params ? ([...genreKeys.all, "metadata", id, params] as const) : ([...genreKeys.all, "metadata", id] as const),
};

export const keywordKeys = {
	all: ["keywords"] as const,
	detail: (id: string) => [...keywordKeys.all, "detail", id] as const,
	metadata: (id: string, params?: { page?: number; limit?: number }) =>
		params ? ([...keywordKeys.all, "metadata", id, params] as const) : ([...keywordKeys.all, "metadata", id] as const),
};

export const collectionKeys = {
	all: ["collections"] as const,
	list: (params: {
		name?: string;
		minItems?: number;
		sortBy: "name" | "createdAt";
		sortOrder: "asc" | "desc";
		page: number;
		limit: number;
	}) => [...collectionKeys.all, "list", params] as const,
	detail: (id: string) => [...collectionKeys.all, "detail", id] as const,
};

/** Playlists belong to the active profile; the profile switch removes them with the other profile-scoped keys. */
export const playlistKeys = {
	all: ["playlists"] as const,
	list: () => [...playlistKeys.all, "list"] as const,
	detail: (playlistId: string) => [...playlistKeys.all, "detail", playlistId] as const,
	items: (playlistId: string) => [...playlistKeys.all, "items", playlistId] as const,
};

export const companyKeys = {
	all: ["companies"] as const,
	list: () => [...companyKeys.all, "list"] as const,
	detail: (id: string) => [...companyKeys.all, "detail", id] as const,
	metadata: (id: string, params?: { page?: number; limit?: number }) =>
		params ? ([...companyKeys.all, "metadata", id, params] as const) : ([...companyKeys.all, "metadata", id] as const),
};

export const profileKeys = {
	all: ["profiles"] as const,
	adminUserProfiles: (userId: string) => ["admin", "users", userId, "profiles"] as const,
	adminUserProfilePreferences: (userId: string, profileId: string) =>
		[...profileKeys.adminUserProfiles(userId), profileId, "preferences"] as const,
	preferences: (profileId: string) => [...profileKeys.all, profileId, "preferences"] as const,
	pinStatus: (profileId: string) => [...profileKeys.all, profileId, "pin-status"] as const,
	policies: () => [...profileKeys.all, "policies"] as const,
};

export const mediaKeys = {
	files: () => ["media-files"] as const,
	byMetadata: (metadataId: string | null | undefined) => ["media-files", "by-metadata", metadataId] as const,
	byEpisode: (episodeId: string | null | undefined) => ["media-files", "by-episode", episodeId] as const,
	/** First-file-only projection (`id,metadataId`, limit 1) for card link targets; a different shape from `byMetadata`/`byEpisode`, so its own keys. */
	firstByMetadata: (metadataId: string | null | undefined) => ["media-files", "first-by-metadata", metadataId] as const,
	firstByEpisode: (episodeId: string | null | undefined) => ["media-files", "first-by-episode", episodeId] as const,
	technical: (mediaFileId: string | null | undefined) => ["media-files", mediaFileId, "technical"] as const,
	/** The playback shell read: core file fields plus the `include=streams` fragment. */
	playback: (mediaFileId: string) => ["media-files", mediaFileId, "playback"] as const,
	markers: (mediaFileId: string) => ["media-files", mediaFileId, "markers"] as const,
	chapters: (mediaFileId: string) => ["media-files", mediaFileId, "chapters"] as const,
	artifacts: (mediaFileId?: string) => ["media-files", mediaFileId, "artifacts"] as const,
	artifactContent: (mediaFileId?: string, artifactId?: string) => ["media-files", mediaFileId, "artifacts", artifactId, "vtt"] as const,
	adminFiles: (params?: {
		page?: number;
		limit?: number;
		fileName?: string;
		libraryId?: string;
		sortBy?: NonNullable<MediaFileSorting["sortBy"]>;
		sortOrder?: NonNullable<MediaFileSorting["sortOrder"]>;
	}) => (params ? (["admin", "media-files", params] as const) : (["admin", "media-files"] as const)),
	adminFile: (id: string) => ["admin", "media-file", id] as const,
	adminByMetadata: (metadataId: string) => ["admin", "media-files", "by-metadata", metadataId] as const,
	listPage: (params: { metadataId?: string; episodeId?: string; q: string; page: number }) => ["media-files", "list-page", params] as const,
};

export const pluginKeys = {
	all: ["plugins"] as const,
	list: () => [...pluginKeys.all, "list"] as const,
	uiManifest: () => [...pluginKeys.all, "ui-manifest"] as const,
	catalog: () => [...pluginKeys.all, "catalog"] as const,
	repositories: () => [...pluginKeys.all, "repositories"] as const,
	playbackPreRoll: (pluginId: string, mediaFileId: string) => [...pluginKeys.all, "pre-roll", pluginId, mediaFileId] as const,
	search: (pluginId: string, term: string) => [...pluginKeys.all, "search", pluginId, term] as const,
	/** Every schema data source of one plugin (prefix for whole-plugin invalidation). */
	schemaSourceAll: (pluginId: string) => [...pluginKeys.all, "schema-source", pluginId] as const,
	/** One resolved schema source read (`path` + `query` are the endpoint contract). */
	schemaSource: (pluginId: string, path: string, query: Record<string, string> | undefined) =>
		[...pluginKeys.schemaSourceAll(pluginId), path, query] as const,
	/** Every query variant of one schema source path (prefix for path-scoped invalidation). */
	schemaSourcePath: (pluginId: string, path: string) => [...pluginKeys.schemaSourceAll(pluginId), path] as const,
};

export const adminKeys = {
	all: ["admin"] as const,
	apiKeys: () => [...adminKeys.all, "api-keys"] as const,
	profilePolicies: () => [...adminKeys.all, "profile-policies"] as const,
	profilePolicyRules: () => [...adminKeys.all, "profile-policies", "rules"] as const,
	profilePolicyTemplates: () => [...adminKeys.all, "profile-policies", "templates"] as const,
	contentRatings: () => [...adminKeys.all, "profile-policies", "ratings"] as const,
	usersAll: () => [...adminKeys.all, "users"] as const,
	// One prefix per admin user: every per-user read (detail, sessions, full
	// composite, profile list) nests under it, so a single invalidation of the
	// prefix refreshes all of them after any per-user mutation.
	userPrefix: (userId: string | undefined) => [...adminKeys.all, "users", userId] as const,
	users: (
		search: string,
		params?: { page?: number; limit?: number; role?: "admin" | "user" | undefined; status?: "active" | "blocked" | undefined },
	) => {
		// The "list" discriminant keeps the collection namespace disjoint from
		// userPrefix(userId): a search equal to a user id must not collide with
		// (or be prefix-invalidated as) that user's detail keys. usersAll()
		// remains the shared root that invalidates both namespaces.
		const base = [...adminKeys.all, "users", "list", search] as const;

		return params ? ([...base, params] as const) : base;
	},
	user: (userId: string) => [...adminKeys.userPrefix(userId)] as const,
	userSessions: (userId: string) => [...adminKeys.userPrefix(userId), "sessions"] as const,
	userFull: (userId?: string) => [...adminKeys.userPrefix(userId), "full"] as const,
	deleteUserPreview: (userId: string) => [...adminKeys.userPrefix(userId), "delete-preview"] as const,
	deleteProfilePreview: (userId: string, profileId: string) =>
		[...adminKeys.userPrefix(userId), "profiles", profileId, "delete-preview"] as const,
	plugins: () => [...adminKeys.all, "plugins"] as const,
	pluginGrant: (pluginId: string) => [...adminKeys.all, "plugin-grant", pluginId] as const,
	pluginContributionsAll: () => [...adminKeys.all, "plugin-contributions"] as const,
	pluginContributions: (pluginId: string) => [...adminKeys.pluginContributionsAll(), pluginId] as const,
	pluginOperations: (pluginId: string) => [...adminKeys.all, "plugin-operations", pluginId] as const,
	pluginUi: (pluginId: string) => [...adminKeys.all, "plugins", pluginId, "ui"] as const,
	pluginConfig: (pluginId: string) => [...adminKeys.plugins(), pluginId, "config"] as const,
	workerOperations: (params?: { page?: number; limit?: number; status?: WorkerStatusFilter }) =>
		params ? ([...adminKeys.all, "worker-operations", params] as const) : ([...adminKeys.all, "worker-operations"] as const),
	workerOperation: (operationId: string) => [...adminKeys.all, "worker-operation", operationId] as const,
	workers: () => [...adminKeys.all, "workers"] as const,
	workerWatchdog: () => [...adminKeys.all, "worker-watchdog"] as const,
	workerHistoryPurgePreviewAll: () => [...adminKeys.all, "worker-history-purge-preview"] as const,
	workerHistoryPurgePreview: (status: string, olderThanDays: number) =>
		[...adminKeys.workerHistoryPurgePreviewAll(), status, olderThanDays] as const,
	processes: () => [...adminKeys.all, "processes"] as const,
	workerOperationJobs: (operationId: string, params?: { page?: number; limit?: number; status?: WorkerJobState; search?: string }) =>
		params
			? ([...adminKeys.all, "worker-operation-jobs", operationId, params] as const)
			: ([...adminKeys.all, "worker-operation-jobs", operationId] as const),
	workerOperationJobsPrefix: () => [...adminKeys.all, "worker-operation-jobs"] as const,
	stats: () => [...adminKeys.all, "stats"] as const,
	updateStatus: () => [...adminKeys.all, "update-status"] as const,
	updateHistoryAll: () => [...adminKeys.all, "update-history"] as const,
	updateHistory: (page: number, limit: number) => [...adminKeys.updateHistoryAll(), page, limit] as const,
	cacheStats: () => [...adminKeys.all, "cache-stats"] as const,
	logFiles: () => [...adminKeys.all, "log-files"] as const,
	logCleanupPreview: () => [...adminKeys.all, "log-cleanup-preview"] as const,
	logsAll: ["admin-logs"] as const,
	logs: (params: object) => ["admin-logs", params] as const,
	audit: (params: object) => ["admin-audit", params] as const,
	auditSummary: (params: object) => ["admin-audit-summary", params] as const,
	auditOptions: () => ["admin-audit-options"] as const,
	filesystemBrowse: (path?: string) => [...adminKeys.all, "filesystem", "browse", path] as const,
	workerOperationPrefix: () => [...adminKeys.all, "worker-operation"] as const,
	genres: (search?: string, params?: { page?: number; limit?: number }) => {
		const base = search ? (["admin-genres", search] as const) : (["admin-genres"] as const);

		return params ? ([...base, params] as const) : base;
	},
	keywords: (search?: string, params?: { page?: number; limit?: number }) => {
		const base = search ? (["admin-keywords", search] as const) : (["admin-keywords"] as const);

		return params ? ([...base, params] as const) : base;
	},
	people: (search?: string, params?: { page?: number; limit?: number }) => {
		const base = search ? (["admin-people", search] as const) : (["admin-people"] as const);

		return params ? ([...base, params] as const) : base;
	},
	collections: (
		search?: string,
		params?: {
			page?: number;
			limit?: number;
			sortBy?: NonNullable<CollectionSorting["sortBy"]>;
			sortOrder?: NonNullable<CollectionSorting["sortOrder"]>;
		},
	) => {
		const base = search ? (["admin-collections", search] as const) : (["admin-collections"] as const);

		return params ? ([...base, params] as const) : base;
	},
	collectionDetail: (id: string) => [...adminKeys.collections(), id] as const,
	companies: (search?: string, params?: { page?: number; limit?: number }) => {
		const base = search ? (["admin-companies", search] as const) : (["admin-companies"] as const);

		return params ? ([...base, params] as const) : base;
	},
	resources: (hours?: number) => [...adminKeys.all, "resources", ...(hours === undefined ? [] : [hours])] as const,
	trickplayStats: () => [...adminKeys.all, "trickplay", "stats"] as const,
	trickplayDeletePreview: (mediaFileIds: string[]) => [...adminKeys.all, "trickplay", "delete-preview", mediaFileIds] as const,
	trickplayRegenerationReport: (operationId: string) => [...adminKeys.all, "trickplay", "regeneration-report", operationId] as const,
	artifactStats: () => [...adminKeys.all, "artifacts", "stats"] as const,
	derivativesSummary: () => [...adminKeys.all, "derivatives", "summary"] as const,
	ffmpegCapabilities: () => [...adminKeys.all, "ffmpeg-capabilities"] as const,
	analytics: (days?: number) => (days ? ([...adminKeys.all, "analytics", days] as const) : ([...adminKeys.all, "analytics"] as const)),
	liveActivity: () => [...adminKeys.all, "live-activity"] as const,
	endedLiveSessions: () => [...adminKeys.all, "live-activity", "ended"] as const,
	backups: () => [...adminKeys.all, "database", "backups"] as const,
	databaseRestoreResult: () => [...adminKeys.all, "database", "restore-result"] as const,
	backupTargets: () => [...adminKeys.all, "backups", "targets"] as const,
	databaseMigrations: () => [...adminKeys.all, "database", "migrations"] as const,
	metadataProviders: () => [...adminKeys.all, "metadata-providers"] as const,
	mediaMarkers: () => [...adminKeys.all, "media-markers"] as const,
	mediaMarkersList: (filters: { type?: string | undefined; source?: string | undefined; q?: string | undefined }) =>
		[...adminKeys.mediaMarkers(), filters] as const,
	mediaMarkersForFile: (mediaFileId: string) => [...adminKeys.mediaMarkers(), "file", mediaFileId] as const,
	remoteAccessDiagnostics: () => [...adminKeys.all, "network", "remote-access"] as const,
	announcement: () => [...adminKeys.all, "announcement"] as const,
	curationFindingsAll: () => [...adminKeys.all, "curation-findings"] as const,
	curationFindings: (filters: object) => [...adminKeys.curationFindingsAll(), filters] as const,
	curationCandidates: (libraryId: string, filePath: string) => [...adminKeys.all, "curation-candidates", libraryId, filePath] as const,
};

export const providersKeys = {
	all: ["providers"] as const,
	search: (mediaType: string, query: { title: string; year?: number; providerId?: string; externalId?: string }) =>
		[
			...providersKeys.all,
			"search",
			mediaType,
			query.title,
			query.year ?? null,
			query.providerId ?? null,
			query.externalId ?? null,
		] as const,
	configurations: () => [...providersKeys.all, "configurations"] as const,
};

export const watchedHistoryKeys = {
	all: ["watched-history"] as const,
	/** Prefix for every history-list variant (distinct from insights/wrapped). */
	listAll: () => [...watchedHistoryKeys.all, "list"] as const,
	list: (limit: number) => [...watchedHistoryKeys.listAll(), limit] as const,
	insights: (range: string) => [...watchedHistoryKeys.all, "insights", range] as const,
	wrapped: (year?: number) =>
		year ? ([...watchedHistoryKeys.all, "wrapped", year] as const) : ([...watchedHistoryKeys.all, "wrapped"] as const),
};

/** One title's paged viewing list; the server scopes it to the active profile. */
export const titleHistoryKeys = {
	all: ["title-history"] as const,
	forTitle: (metadataId: string) => [...titleHistoryKeys.all, metadataId] as const,
};

export const discoveryKeys = {
	all: ["discover"] as const,
	hero: () => [...discoveryKeys.all, "hero"] as const,
	shelf: (shelf: string) => [...discoveryKeys.all, "shelf", shelf] as const,
	upcomingAll: () => [...discoveryKeys.all, "upcoming"] as const,
	upcoming: (params: object) => [...discoveryKeys.upcomingAll(), params] as const,
	random: (request: object, attempt: number) => [...discoveryKeys.all, "random", request, attempt] as const,
	top10: (window: Top10Window) => [...discoveryKeys.all, "top10", window] as const,
};

export const episodeKeys = {
	all: ["episodes"] as const,
	/** One episode by id with the minimal player episode projection. */
	byId: (episodeId: string) => [...episodeKeys.all, "by-id", episodeId] as const,
	bySeason: (seasonId: string | null, params?: { page?: number; limit?: number }) =>
		params ? ([...episodeKeys.all, seasonId, params] as const) : ([...episodeKeys.all, seasonId] as const),
	byMetadata: (metadataId: string, limit?: number) =>
		limit !== undefined
			? ([...episodeKeys.all, "metadata", metadataId, limit] as const)
			: ([...episodeKeys.all, "metadata", metadataId] as const),
	/** Details-projection episodes of one season (a different fields shape from `bySeason`'s drawer projection). */
	detailsBySeason: (seasonId: string | null) => [...episodeKeys.all, "details", seasonId] as const,
	upNextAll: (metadataId: string) => [...episodeKeys.all, "up-next", metadataId] as const,
	upNext: (metadataId: string, limit: number) => [...episodeKeys.upNextAll(metadataId), limit] as const,
	neighborsAll: (metadataId: string) => [...episodeKeys.all, "neighbors", metadataId] as const,
	neighbors: (metadataId: string, episodeId: string) => [...episodeKeys.neighborsAll(metadataId), episodeId] as const,
	seriesProgress: (metadataId: string) => [...episodeKeys.all, "progress", metadataId] as const,
};

export const seasonKeys = {
	all: ["seasons"] as const,
	/**
	 * Prefix of every with-progress (`include=progress`) read, mirroring
	 * `mePlaybackKeys.progressAll`/`episodeKeys.seriesProgress`: progress and
	 * watch-state changes invalidate this one prefix to refresh the active
	 * profile's per-season watched counts wherever they are mounted.
	 */
	progressAll: () => [...seasonKeys.all, "progress"] as const,
	/** With-progress reads are a different payload shape, so they carry their own discriminant. */
	byMetadata: (metadataId: string, includeProgress?: boolean) =>
		includeProgress ? ([...seasonKeys.progressAll(), metadataId] as const) : ([...seasonKeys.all, metadataId] as const),
};

export const personKeys = {
	all: ["person"] as const,
	detail: (personId: string) => ["person", personId] as const,
};

export const downloadKeys = {
	all: ["downloads"] as const,
	listAll: () => [...downloadKeys.all, "list"] as const,
	listParams: (params: object) => [...downloadKeys.listAll(), params] as const,
	status: (jobId?: string | null) => [...downloadKeys.all, "status", jobId] as const,
	autoDeletePreview: () => [...downloadKeys.all, "auto-delete", "preview"] as const,
	smartPlan: (metadataId: string, limit?: number) =>
		limit === undefined
			? ([...downloadKeys.all, "smart", metadataId] as const)
			: ([...downloadKeys.all, "smart", metadataId, limit] as const),
	smartPlanAll: () => [...downloadKeys.all, "smart"] as const,
	adminJobs: (params?: object) =>
		params ? ([...downloadKeys.all, "admin", "jobs", params] as const) : ([...downloadKeys.all, "admin", "jobs"] as const),
};
