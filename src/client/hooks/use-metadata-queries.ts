import type {
	MetadataByIdResponse,
	MetadataInclude,
	MetadataListInclude,
	MetadataSorting,
	MetadataState,
	MetadataType,
	MetadataWithRelation,
	PaginatedResponse,
	SelectFields,
} from "@reelvault/sdk";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import {
	detailsMetadataFields,
	discoverCardFields,
	type LegacyMetadataDetailFields,
	metadataCardFields,
	metadataCastFields,
	metadataDetailsFields,
	metadataInfoFields,
	type SelectListFields,
} from "../utils/fields";
import { fetchAllPages } from "../utils/query-helpers";
import { metadataKeys } from "../utils/query-keys";

/** Every list row that renders a card asks for its images and genres; `state` is the profile watch state. */
const CARD_INCLUDES: MetadataListInclude[] = ["state", "images", "genres", "rating"];

export function useMetadata(metadataId: string) {
	return useQuery({
		queryKey: metadataKeys.byId(metadataId),
		queryFn: () => reelvault.metadata.getById(metadataId, { fields: metadataDetailsFields, include: ["images", "genres"] }),
		enabled: Boolean(metadataId),
		staleTime: Number.POSITIVE_INFINITY,
	});
}

/**
 * The details hero row in one granular request: the projected title row (crew, rating, collections,
 * companies, keywords and images included) plus the profile `state`, via the by-id read. Action
 * decisions come from their own by-id `include=actions` query below; smart play, playback progress
 * and the viewer's rating are separate small queries owned by their sections, so the hero paints on
 * this row alone. `providers` has no include yet and stays an optional legacy field.
 */
export type DetailsMetadata = SelectFields<MetadataByIdResponse, typeof detailsMetadataFields> &
	LegacyMetadataDetailFields & {
		state?: MetadataState;
		/** The provider rows ride `include=externalIds`; the SDK types the fragment optional. */
		externalIds?: MetadataWithRelation["providers"];
	};

/** The by-id fragments the details hero draws; every one of them is opt-in in 1.7. */
const DETAILS_INCLUDES: MetadataInclude[] = [
	"state",
	"images",
	"genres",
	"collections",
	"companies",
	"crew",
	"keywords",
	"rating",
	"externalIds",
];

export const detailsMetadataQueryOptions = (id: string) =>
	queryOptions({
		queryKey: metadataKeys.details(id),
		queryFn: async (): Promise<DetailsMetadata> =>
			await reelvault.metadata.getById(id, { fields: detailsMetadataFields, include: DETAILS_INCLUDES }),
		staleTime: 30_000,
	});

export function useDetailsMetadata(id: string) {
	return useQuery({ ...detailsMetadataQueryOptions(id), enabled: Boolean(id) });
}

/** The server-owned action decisions for one title (`include=actions` on the by-id core read). */
export const detailsActionsQueryOptions = (id: string) =>
	queryOptions({
		queryKey: metadataKeys.detailsActions(id),
		queryFn: async () => (await reelvault.metadata.getById(id, { include: ["actions"] })).actions,
		staleTime: 30_000,
	});

export function useDetailsActions(id: string) {
	return useQuery({ ...detailsActionsQueryOptions(id), enabled: Boolean(id) });
}

/** The cast of a title from its own request, so the header never waits for hundreds of people. */
export function useMetadataCast(metadataId: string, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: metadataKeys.cast(metadataId),
		queryFn: async () => (await reelvault.metadata.getById(metadataId, { fields: metadataCastFields, include: ["cast"] })).cast,
		enabled: (options?.enabled ?? true) && Boolean(metadataId),
		staleTime: 5 * 60_000,
	});
}

export function useMetadataRelated(metadataId: string, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: metadataKeys.related(metadataId),
		// `getSimilar` carries no `state` yet; mounted cards join the shared state batch themselves.
		queryFn: () => reelvault.metadata.getSimilar(metadataId, { fields: metadataCardFields }),
		enabled: (options?.enabled ?? true) && Boolean(metadataId),
		staleTime: 1000 * 60 * 60,
	});
}

export function useMetadataSimilarByActor(actorId?: string, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: metadataKeys.similarByActor(actorId),
		queryFn: () => {
			if (!actorId) return Promise.resolve({ data: [], total: 0, page: 1, limit: 0, totalPages: 0, hasMore: false });

			// The rail presents the actor's filmography in full, so a default
			// first page must not truncate it.
			return fetchAllPages((page) =>
				reelvault.metadata.getAll({
					castIds: actorId,
					fields: metadataCardFields,
					include: CARD_INCLUDES,
					sortBy: "castOrder",
					sortOrder: "asc",
					limit: 100,
					page,
				}),
			);
		},
		enabled: (options?.enabled ?? true) && Boolean(actorId),
		staleTime: 1000 * 60 * 60,
	});
}

/** A collection row projected like a card, plus the profile state and the relations a legacy server still sends. */
export type CollectionMetadataRow = SelectListFields<typeof metadataInfoFields> & { state?: MetadataState };

export const metadataCollectionQueryOptions = (
	collectionId?: string,
	sort?: { sortBy?: NonNullable<MetadataSorting["sortBy"]>; sortOrder?: "asc" | "desc" },
) => {
	const sortBy = sort?.sortBy ?? "releaseDate";
	const sortOrder = sort?.sortOrder ?? "asc";

	return queryOptions({
		queryKey: metadataKeys.collection(collectionId, sortBy, sortOrder),
		// The collection page, timeline and playback order all treat this as
		// the whole collection, so a default first page must not truncate it.
		queryFn: async (): Promise<PaginatedResponse<CollectionMetadataRow>> =>
			fetchAllPages((page) =>
				reelvault.metadata.getAll({
					collectionIds: collectionId,
					fields: metadataInfoFields,
					include: CARD_INCLUDES,
					sortBy,
					sortOrder,
					limit: 100,
					page,
				}),
			),
		enabled: Boolean(collectionId),
		staleTime: 1000 * 60 * 60,
	});
};

export function useMetadataCollection(
	collectionId?: string,
	sort?: { sortBy?: NonNullable<MetadataSorting["sortBy"]>; sortOrder?: "asc" | "desc" },
	options?: { enabled?: boolean },
) {
	return useQuery({
		...metadataCollectionQueryOptions(collectionId, sort),
		enabled: (options?.enabled ?? true) && Boolean(collectionId),
	});
}

export const metadataPersonQueryOptions = (personId: string) =>
	queryOptions({
		queryKey: metadataKeys.person(personId),
		// The filmography renders as the person's complete output (counts and
		// stats included), so a `limit: 100` first page must not truncate it.
		queryFn: () =>
			fetchAllPages((page) =>
				reelvault.metadata.getAll({
					personIds: personId,
					fields: metadataCardFields,
					include: CARD_INCLUDES,
					sortBy: "releaseDate",
					sortOrder: "desc",
					limit: 100,
					page,
				}),
			),
		enabled: Boolean(personId),
		staleTime: 1000 * 60 * 60,
	});

export function useMetadataPerson(personId: string) {
	return useQuery(metadataPersonQueryOptions(personId));
}

export const metadataPopularQueryOptions = (limit = 10) =>
	queryOptions({
		queryKey: metadataKeys.popular(limit),
		queryFn: async () => {
			const page = await reelvault.metadata.getAll({
				fields: metadataInfoFields,
				include: CARD_INCLUDES,
				sortBy: "popularity",
				sortOrder: "desc",
				limit,
			});

			return page;
		},
		staleTime: 1000 * 60 * 5,
	});

export function useMetadataPopular(limit = 10) {
	return useQuery(metadataPopularQueryOptions(limit));
}

export function useMetadataRecentlyAdded(limit = 10, type?: MetadataType, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: metadataKeys.recentlyAdded(limit, type),
		queryFn: async () => {
			const page = await reelvault.metadata.getAll({
				fields: discoverCardFields,
				include: CARD_INCLUDES,
				// Last file added, so a show with new episodes moves to the front.
				sortBy: "recentlyAdded",
				sortOrder: "desc",
				hasMediaFiles: true,
				limit,
				type,
			});

			return page;
		},
		enabled: options?.enabled ?? true,
		staleTime: 1000 * 60 * 5,
	});
}

/**
 * Poster-card data for a known list of titles (e.g. global search hits, which carry only id, title and
 * image), so they render as the same MetadataCard as every other grid. One request; keeps the input order.
 */
export function useMetadataCards(ids: readonly string[]) {
	return useQuery({
		queryKey: metadataKeys.cards(ids),
		queryFn: async () => {
			const page = await reelvault.metadata.getAll({
				metadataIds: ids.join(","),
				fields: metadataCardFields,
				include: CARD_INCLUDES,
				limit: ids.length,
			});

			return page;
		},
		enabled: ids.length > 0,
		staleTime: 300_000,
		select: (response) => {
			const byId = new Map(response.data.map((item) => [item.id, item]));

			return ids.flatMap((id) => {
				const item = byId.get(id);

				return item ? [item] : [];
			});
		},
	});
}
