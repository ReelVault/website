import type {
	Collection,
	CollectionWithRelations,
	Company,
	DiscoverListInclude,
	Episode,
	EpisodeWithRelations,
	Library,
	MediaFileListItem,
	MediaFileWithRelation,
	Metadata,
	MetadataListItem,
	MetadataNewContentFields,
	MetadataWithRelation,
	Person,
	Profile,
	SeasonListItem,
	WatchedHistoryWithRelations,
} from "@reelvault/sdk";
import type { RequireFields, SelectFields } from "@reelvault/sdk/common/fields";
import { defineFields } from "@reelvault/sdk/common/fields";

/** The card projection: the relation row plus the server's new-content fields. */
type MetadataCardProjection = MetadataWithRelation & MetadataNewContentFields;

/**
 * The row a metadata list endpoint returns: the SDK list item — the core title plus
 * the fragments its `include` actually asked for — with its new-content fields.
 */
type NewContentFields = MetadataNewContentFields;
type MetadataListRow = MetadataListItem & NewContentFields;

/**
 * A list row projected by `fields`: exactly the named paths of the SDK list item.
 * `rating` rides the `include` fragments rather than the projection, so it stays the
 * SDK list item's optional fragment instead of a projected required key.
 */
export type SelectListFields<F extends string> = Omit<SelectFields<MetadataListRow, F>, "rating"> & Pick<MetadataListItem, "rating">;

/** The metadata a card renders, from a list row or a richer details row. */
export type MetadataCardMetadata = Omit<
	RequireFields<MetadataListRow, typeof metadataCardFields>,
	keyof NewContentFields | "genres" | "images" | "rating"
> &
	Pick<MetadataListItem, "rating"> &
	Partial<NewContentFields> & {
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
	"newContent",
);

/**
 * The card-list request fragment shared by every poster grid: profile state, poster images,
 * genres and rating. `imageTypes` keeps only the poster in `images`, so backdrops, logos and
 * thumbnails stay on the server.
 */
export const metadataCardQuery = {
	include: ["state", "images", "genres", "rating"] satisfies DiscoverListInclude[],
	imageTypes: "poster",
} as const;

/** The hero of the dashboard also reads the overview of its few slides. */
export const discoverHeroFields = defineFields<MetadataCardProjection>()(
	"id",
	"type",
	"title",
	"overview",
	"releaseDate",
	"rating",
	"genres.id",
	"genres.name",
	"images.imageType",
	"images.data.id",
	"images.data.updatedAt",
	"newContent",
);

/** The row shape of a discover shelf: what a card renders and nothing else. */
export type DiscoverCardMetadata = SelectListFields<typeof metadataCardFields>;

/** The row shape of a hero slide. */
export type DiscoverMetadata = SelectListFields<typeof discoverHeroFields>;

export const metadataInfoFields = defineFields<MetadataWithRelation & MetadataNewContentFields>()(
	"id",
	"type",
	"title",
	"overview",
	"releaseDate",
	"genres.id",
	"genres.name",
	"images.imageType",
	"images.data.id",
	"images.data.updatedAt",
	"rating",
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
type CollectionList = Collection & { metadataCount: number; posterImages: Array<{ imageId: string; updatedAt: string }> };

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
	Collection & { images?: Array<{ imageType: string; data: { id: string; updatedAt: string } | null }> }
>()("id", "name", "sortMode", "images.imageType", "images.data.id", "images.data.updatedAt");

/** Admin catalog grid: the columns and badges rendered by MetadataAdminCard. */
export const adminMetadataListFields = defineFields<MetadataWithRelation>()(
	"id",
	"type",
	"title",
	"releaseDate",
	"rating",
	"images.imageType",
	"images.data.id",
	"images.data.updatedAt",
);

export type AdminMetadataListItem = SelectListFields<typeof adminMetadataListFields>;

export const libraryListFields = defineFields<Library>()("id", "type", "name", "imageId", "icon");

type SeasonView = SeasonListItem & { title: string | null; posterId: string | null };

export const seasonFields = defineFields<SeasonView>()(
	"id",
	"metadataId",
	"seasonNumber",
	"title",
	"overview",
	"posterId",
	"progress.watchedCount",
	"progress.totalCount",
	"progress.percent",
);

/**
 * A season list row projected by `seasonFields`: `progress` rides the `include`
 * fragment rather than the projection, so it stays the SDK list item's optional
 * fragment instead of a projected required key (present only when requested).
 */
export type SeasonListRow = Omit<SelectFields<SeasonListItem, typeof seasonFields>, "progress"> & Pick<SeasonListItem, "progress">;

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
	"preferredMediaFileId",
	// Drawer rows read only identity/default/duration of each file — whole file rows (streams, paths) would ship for up to 500 episodes.
	"mediaFiles.id",
	"mediaFiles.isDefault",
	"mediaFiles.duration",
);

/** Slim episode index for progress counts and the history dialog picker: identity, season link, label, file ids. */
export const episodeIndexFields = defineFields<EpisodeWithRelations>()("id", "seasonId", "title", "episodeNumber", "mediaFiles.id");

/** The player's background episode context: identity, season link, number and title only. */
export const playerEpisodeFields = defineFields<Episode>()("id", "seasonId", "episodeNumber", "title");

/** Media-file rows as the details versions section, multiple-files badge and player version switcher read them. */
export const mediaFileListFields = defineFields<MediaFileListItem>()(
	"id",
	"episodeId",
	"movieId",
	"isDefault",
	"fileName",
	"size",
	"duration",
	"bitRate",
	"formatName",
	"qualityTag",
	"source",
	"edition",
	"libraryId",
);

/** The player's start-blocking title context: the header title and the year used in next-episode labels. */
export const playbackMetadataFields = defineFields<Metadata>()("title", "releaseDate");

/** The player's start-blocking media-file row: identity for the follow-up reads plus the streams the session needs. */
export const playbackMediaFileFields = defineFields<MediaFileWithRelation>()(
	"id",
	"metadataId",
	"episodeId",
	"duration",
	"audioStreams",
	"videoStreams",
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
	"preferredMediaFileId",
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

export const profileListFields = defineFields<Profile>()(
	"id",
	"userId",
	"name",
	"avatarUrl",
	"hasPin",
	"policyId",
	"createdAt",
	"updatedAt",
);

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
