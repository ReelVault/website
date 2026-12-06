import type {
	Collection,
	CollectionWithRelations,
	Company,
	EpisodeWithRelations,
	FieldPath,
	Library,
	MediaFileWithRelation,
	MetadataWithRelation,
	Person,
	Profile,
	Season,
	SelectFields,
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

/**
 * One projection for every discovery section: poster cards plus the dashboard
 * hero (which adds the overview, collection link and backdrop).
 */
export const discoverFields = defineFields<MetadataCardProjection>()(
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

/** The row shape returned by the projected discover view, shared by its consumers. */
export type DiscoverMetadata = SelectFields<MetadataWithRelation, typeof discoverFields>;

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
	"cast.role",
	"cast.character",
	"cast.sortOrder",
	"cast.data.id",
	"cast.data.name",
	"cast.data.imageId",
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

/** Details composite projection: the current details fields plus the cast image cache key. */
export const detailsViewFields = `${metadataDetailsFields},cast.data.updatedAt` as const;

export const metadataRecentlyAddedFields = defineFields<MetadataWithRelation & OptionalNewContentFields>()(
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
	"createdAt",
	"latestMediaCreatedAt",
	"newContent",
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

export type AdminMetadataListItem = SelectFields<MetadataWithRelation, typeof adminMetadataListFields>;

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
	"mediaFiles",
);

export const personDetailsFields = defineFields<Person>()("id", "name", "imageId", "biography", "birthday", "knownCredits", "updatedAt");

export const profileListFields = defineFields<Profile>()("id", "userId", "name", "avatarUrl", "pin", "policyId", "createdAt", "updatedAt");

export const watchlistFields = defineFields<Watchlist>()("id", "metadataId", "createdAt");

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
export const adminMediaFileFields = defineFields<MediaFileWithRelation>()(
	"id",
	"fileName",
	"filePath",
	"formatName",
	"duration",
	"size",
	"isDefault",
	"qualityTag",
	"source",
	"library.name",
	"audioStreamCount",
	"subtitleCount",
	"episodeId",
);
