import type {
	Collection,
	CollectionWithRelations,
	Company,
	EpisodeWithRelations,
	FieldPath,
	Library,
	MediaFileListItem,
	MediaFileWithRelation,
	MetadataListItem,
	MetadataWithRelation,
	Person,
	Profile,
	RequireFields,
	Season,
	SelectFields,
	WatchedHistoryWithRelations,
	Watchlist,
} from "@reelvault/sdk";
import type { OptionalNewContentFields } from "@/utils/new-content-badge";

type JoinPaths<Paths extends readonly string[], Result extends string = ""> = Paths extends readonly [
	infer Head extends string,
	...infer Tail extends string[],
]
	? JoinPaths<Tail, Result extends "" ? Head : `${Result},${Head}`>
	: Result;

/**
 * Local copy of the SDK `defineFields` helper (trivial `paths.join(",")`) so field
 * definitions do not pull the full @reelvault/sdk barrel into route chunks.
 */
export function defineFields<T>(): <const Paths extends ReadonlyArray<FieldPath<T>>>(...paths: Paths) => JoinPaths<Paths>;

export function defineFields<T>() {
	return (...paths: ReadonlyArray<FieldPath<T>>): string => paths.join(",");
}

/** The optional new-content fields are ignored by older servers and read by newer ones. */
type MetadataCardProjection = MetadataWithRelation & OptionalNewContentFields;

/**
 * The row a metadata list endpoint returns: the list item. Relations the list row no
 * longer carries stay in the projection strings (the server drops unknown paths) and
 * here as optional legacy fields, so a row that still sends them renders as before
 * and one that does not degrades instead of claiming they exist.
 */
type NewContentFields = Pick<OptionalNewContentFields, "latestMediaCreatedAt" | "newContent">;
type MetadataListRow = MetadataListItem & NewContentFields;

export type LegacyMetadataRelations = Partial<
	Pick<MetadataWithRelation, "cast" | "collections" | "companies" | "crew" | "keywords" | "lockedFields" | "providers" | "rating">
>;

/** Relations even the by-id read does not return yet (everything else rides on `include`). */
export type LegacyMetadataDetailFields = Partial<Pick<MetadataWithRelation, "lockedFields" | "providers">>;

/** A list projection plus the relations a legacy server may still send. */
export type SelectListFields<F extends string> = SelectFields<MetadataListRow, F> & LegacyMetadataRelations;

/** The metadata a card renders, from a list row or a richer details row. */
export type MetadataCardMetadata = Omit<
	RequireFields<MetadataListRow, typeof metadataCardFields>,
	keyof NewContentFields | "genres" | "images"
> &
	LegacyMetadataRelations &
	NewContentFields & {
		/** `genres` is an include fragment on list rows: present rows render their chips, absent rows render none. */
		genres?: Array<Pick<MetadataWithRelation["genres"][number], "id" | "name">> | undefined;
		/** `images` is an include fragment too; the poster lookup already treats it as optional. */
		images?:
			| Array<{
					imageType: string;
					data: Pick<NonNullable<MetadataWithRelation["images"][number]["data"]>, "id" | "updatedAt"> | null;
			  }>
			| undefined;
	};

export const metadataCardFields = defineFields<MetadataCardProjection>()(
	"id",
	"type",
	"title",
	"releaseDate",
	"rating",
	"genres.id",
	"genres.name",
	"images.imageType",
	"images.data.id",
	"images.data.updatedAt",
	"latestMediaCreatedAt",
	"newContent",
);

/** The projection of a discover shelf: what a poster card renders. */
export const discoverCardFields = defineFields<MetadataCardProjection>()(
	"id",
	"type",
	"title",
	"releaseDate",
	"rating",
	"genres.id",
	"genres.name",
	"images.imageType",
	"images.data.id",
	"images.data.updatedAt",
	"latestMediaCreatedAt",
	"newContent",
);

/** The hero of the dashboard also reads the overview and the collection link of its few slides. */
export const discoverHeroFields = defineFields<MetadataCardProjection>()(
	"id",
	"type",
	"title",
	"overview",
	"releaseDate",
	"rating",
	"genres.id",
	"genres.name",
	"collections.id",
	"images.imageType",
	"images.data.id",
	"images.data.updatedAt",
	"latestMediaCreatedAt",
	"newContent",
);

/** The row shape of a discover shelf: what a card renders and nothing else. */
export type DiscoverCardMetadata = SelectListFields<typeof discoverCardFields>;

/** The row shape of a hero slide. */
export type DiscoverMetadata = SelectListFields<typeof discoverHeroFields>;

export const metadataInfoFields = defineFields<MetadataWithRelation & OptionalNewContentFields>()(
	"id",
	"type",
	"title",
	"overview",
	"releaseDate",
	"genres.id",
	"genres.name",
	"collections.id",
	"collections.name",
	"images.imageType",
	"images.data.id",
	"images.data.updatedAt",
	"rating",
	"latestMediaCreatedAt",
	"newContent",
);

export const metadataDetailsFields = defineFields<MetadataWithRelation>()(
	"id",
	"type",
	"title",
	"originalTitle",
	"overview",
	"releaseDate",
	"genres.id",
	"genres.name",
	"collections.id",
	"collections.name",
	"companies.id",
	"companies.name",
	"companies.imageId",
	"crew.job",
	"crew.data.id",
	"crew.data.name",
	"images.imageType",
	"images.data.id",
	"images.data.updatedAt",
	"rating",
	"keywords.id",
	"keywords.name",
	"providers.id",
	"providers.name",
	"providers.externalId",
);

/**
 * The details page hero fields: everything the first screen reads, without the cast list.
 * (`state`/`actions` arrive via `include=`, not fields — see `detailsMetadataQueryOptions`.)
 */
export const detailsMetadataFields = defineFields<MetadataWithRelation>()(
	"id",
	"type",
	"title",
	"originalTitle",
	"overview",
	"releaseDate",
	"genres.id",
	"genres.name",
	"collections.id",
	"collections.name",
	"companies.id",
	"companies.name",
	"companies.imageId",
	"crew.job",
	"crew.data.id",
	"crew.data.name",
	"images.imageType",
	"images.data.id",
	"images.data.updatedAt",
	"rating",
	"keywords.id",
	"keywords.name",
	"providers.id",
	"providers.name",
	"providers.externalId",
);

/** The cast section of a title page, fetched when that section is about to scroll into view. */
export const metadataCastFields = defineFields<MetadataWithRelation>()(
	"cast.role",
	"cast.character",
	"cast.sortOrder",
	"cast.data.id",
	"cast.data.name",
	"cast.data.imageId",
	"cast.data.updatedAt",
);

export const companyListFields = defineFields<Company>()("id", "name", "originalName", "imageId", "updatedAt");
type CollectionList = Collection & { metadataCount: number; posterImages: Array<{ imageId: string; updatedAt: Date }> };

export const collectionListFields = defineFields<CollectionList>()(
	"id",
	"name",
	"sortMode",
	"metadataCount",
	"posterImages.imageId",
	"posterImages.updatedAt",
);

/** `GET /collections/:id` core row; `providers`, `metadataCount` and `posterImages` are not part of this response. */
export const collectionDetailFields = defineFields<Collection>()("id", "name", "sortMode");

/** The same detail row plus the `include=images` fragment the collection hero collage renders. */
export const collectionWithImagesFields = defineFields<
	Collection & { images?: Array<{ imageType: string; data: { id: string; updatedAt: Date } | null }> }
>()("id", "name", "sortMode", "images.imageType", "images.data.id", "images.data.updatedAt");

/** Admin catalog grid: the columns and badges rendered by MetadataAdminCard. */
export const adminMetadataListFields = defineFields<MetadataWithRelation>()(
	"id",
	"type",
	"title",
	"releaseDate",
	"rating",
	"matchScore",
	"hasMissingTranslation",
	"images.imageType",
	"images.data.id",
	"images.data.updatedAt",
);

export type AdminMetadataListItem = SelectListFields<typeof adminMetadataListFields>;

export const libraryListFields = defineFields<Library>()("id", "type", "name", "imageId", "icon");

export const libraryDetailFields = defineFields<Library>()("id", "type", "name", "imageId", "icon");
type SeasonView = Season & { title: string | null; posterId: string | null };

export const seasonFields = defineFields<SeasonView>()("id", "metadataId", "seasonNumber", "title", "overview", "posterId");

export const episodeFields = defineFields<EpisodeWithRelations>()(
	"id",
	"seasonId",
	"imageId",
	"title",
	"overview",
	"episodeType",
	"episodeNumber",
	"absoluteNumber",
	"airDate",
	// Drawer rows read only identity/default/duration of each file — whole file rows (streams, paths) would ship for up to 500 episodes.
	"mediaFiles.id",
	"mediaFiles.isDefault",
	"mediaFiles.duration",
);

/** Slim episode index for progress counts and the history dialog picker: identity, season link, label, file ids. */
export const episodeIndexFields = defineFields<EpisodeWithRelations>()("id", "seasonId", "title", "episodeNumber", "mediaFiles.id");

/** Media-file rows as the details versions section, multiple-files badge and player version switcher read them. */
export const mediaFileListFields = defineFields<MediaFileListItem>()(
	"id",
	"episodeId",
	"movieId",
	"isDefault",
	"fileName",
	"filePath",
	"size",
	"duration",
	"bitRate",
	"formatName",
	"qualityTag",
	"source",
	"edition",
	"libraryId",
);

/** One file's probed streams, as the details info-tab spec badges read them. */
export const mediaFileTechnicalFields = defineFields<MediaFileWithRelation>()(
	"videoStreams.width",
	"videoStreams.height",
	"videoStreams.colorTransfer",
	"videoStreams.doviProfile",
	"videoStreams.bitRate",
	"videoStreams.isDefault",
	"audioStreams.codecName",
	"audioStreams.codecLongName",
	"audioStreams.bitRate",
	"audioStreams.isDefault",
);

/**
 * Details season episodes: the episode fields the cards render plus each file's version label
 * fields (the player drawer's narrower `episodeFields` would blank edition/quality/source text).
 */
export const episodeDetailsFields = defineFields<EpisodeWithRelations>()(
	"id",
	"seasonId",
	"imageId",
	"title",
	"overview",
	"episodeType",
	"episodeNumber",
	"absoluteNumber",
	"airDate",
	"mediaFiles.id",
	"mediaFiles.isDefault",
	"mediaFiles.duration",
	"mediaFiles.fileName",
	"mediaFiles.edition",
	"mediaFiles.qualityTag",
	"mediaFiles.source",
	"mediaFiles.formatName",
);

export type EpisodeDetailsItem = SelectFields<EpisodeWithRelations, typeof episodeDetailsFields>;

export const personDetailsFields = defineFields<Person>()("id", "name", "imageId", "biography", "birthday", "knownCredits", "updatedAt");

export const profileListFields = defineFields<Profile>()("id", "userId", "name", "avatarUrl", "pin", "policyId", "createdAt", "updatedAt");

export const watchlistFields = defineFields<Watchlist>()("id", "metadataId", "createdAt");

/** History card leaves only: title/backdrop identity, watched stamp, minutes, season/episode numbers. */
export const watchedHistoryFields = defineFields<WatchedHistoryWithRelations>()(
	"id",
	"watchedAt",
	"durationWatched",
	"metadata.id",
	"metadata.title",
	"backdrop.id",
	"backdrop.updatedAt",
	"episode.episodeNumber",
	"season.seasonNumber",
);

export const collectionOrderItemFields = defineFields<MetadataWithRelation>()(
	"id",
	"type",
	"title",
	"releaseDate",
	"images.imageType",
	"images.data.id",
	"images.data.updatedAt",
);

export const collectionAdminFields = defineFields<CollectionWithRelations>()(
	"id",
	"name",
	"sortMode",
	"createdAt",
	"updatedAt",
	"providers.id",
	"providers.name",
	"providers.externalId",
);

export const personAdminFields = defineFields<Person>()("id", "name", "imageId");

/** Admin media list projection: the card renders these columns and projected stream counts. */
export const adminMediaFileFields = defineFields<MediaFileListItem>()(
	"id",
	"fileName",
	"filePath",
	"formatName",
	"duration",
	"size",
	"isDefault",
	"qualityTag",
	"source",
	"libraryId",
	"audioStreamCount",
	"subtitleCount",
	"episodeId",
);
