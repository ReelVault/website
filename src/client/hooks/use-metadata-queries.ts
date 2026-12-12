import type { DetailsViewSection, MetadataSorting, MetadataType } from "@reelvault/sdk";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { reelvault } from "../client";
import {
	detailsViewFields,
	discoverCardFields,
	metadataCardFields,
	metadataCastFields,
	metadataDetailsFields,
	metadataInfoFields,
} from "../utils/fields";
import { metadataKeys } from "../utils/query-keys";

export function useMetadata(metadataId: string) {
	return useQuery({
		queryKey: metadataKeys.byId(metadataId),
		queryFn: () => reelvault.metadata.getById(metadataId, { fields: metadataDetailsFields }),
		enabled: Boolean(metadataId),
		staleTime: Number.POSITIVE_INFINITY,
	});
}

/**
 * The details page asks for the composite in three scopes so the header never waits for the file list or the
 * episode tree: the core (user state, smart play) answers first, seasons and files load with their own sections.
 */
const coreSections = ["userState", "smartPlay"] satisfies DetailsViewSection[];
const seasonSections = ["seasons", "userState"] satisfies DetailsViewSection[];
const fileSections = ["mediaFiles", "userState"] satisfies DetailsViewSection[];

export const detailsViewQueryOptions = (id: string) =>
	queryOptions({
		queryKey: [...metadataKeys.detailsView(id), "core"],
		queryFn: () => reelvault.metadata.getDetailsView(id, { fields: detailsViewFields, include: coreSections }),
		staleTime: 30_000,
	});

const detailsSeasonsQueryOptions = (id: string) =>
	queryOptions({
		queryKey: [...metadataKeys.detailsView(id), "seasons"],
		queryFn: () => reelvault.metadata.getDetailsView(id, { fields: detailsViewFields, include: seasonSections }),
		staleTime: 30_000,
	});

const detailsFilesQueryOptions = (id: string) =>
	queryOptions({
		queryKey: [...metadataKeys.detailsView(id), "files"],
		queryFn: () => reelvault.metadata.getDetailsView(id, { fields: detailsViewFields, include: fileSections }),
		staleTime: 30_000,
	});

/** The cast of a title from its own request, so the header never waits for hundreds of people. */
export function useMetadataCast(metadataId: string, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: metadataKeys.cast(metadataId),
		queryFn: async () => (await reelvault.metadata.getById(metadataId, { fields: metadataCastFields })).cast,
		enabled: (options?.enabled ?? true) && Boolean(metadataId),
		staleTime: 5 * 60_000,
	});
}

export function useDetailsView(id: string) {
	return useQuery({ ...detailsViewQueryOptions(id), enabled: Boolean(id) });
}

export function useDetailsSeasonsView(id: string) {
	return useQuery({ ...detailsSeasonsQueryOptions(id), enabled: Boolean(id) });
}

export function useDetailsFilesView(id: string) {
	return useQuery({ ...detailsFilesQueryOptions(id), enabled: Boolean(id) });
}

export function useMetadataRelated(metadataId: string, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: metadataKeys.related(metadataId),
		queryFn: () => reelvault.metadata.getSimilar(metadataId, { fields: metadataCardFields }),
		enabled: (options?.enabled ?? true) && Boolean(metadataId),
		staleTime: 1000 * 60 * 60,
	});
}

export function useMetadataSimilarByActor(actorId?: string, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: metadataKeys.similarByActor(actorId),
		queryFn: () =>
			actorId
				? reelvault.metadata.getAll({
						castIds: actorId,
						fields: metadataCardFields,
						sortBy: "castOrder",
						sortOrder: "asc",
					})
				: Promise.resolve({ data: [], total: 0, page: 1, limit: 0, totalPages: 0, hasMore: false }),
		enabled: (options?.enabled ?? true) && Boolean(actorId),
		staleTime: 1000 * 60 * 60,
	});
}

export const metadataCollectionQueryOptions = (
	collectionId?: string,
	sort?: { sortBy?: NonNullable<MetadataSorting["sortBy"]>; sortOrder?: "asc" | "desc" },
) => {
	const sortBy = sort?.sortBy ?? "releaseDate";
	const sortOrder = sort?.sortOrder ?? "asc";

	return queryOptions({
		queryKey: metadataKeys.collection(collectionId, sortBy, sortOrder),
		queryFn: () =>
			reelvault.metadata.getAll({
				collectionIds: collectionId,
				fields: metadataInfoFields,
				sortBy,
				sortOrder,
			}),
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
		queryFn: () =>
			reelvault.metadata.getAll({
				personIds: personId,
				fields: metadataCardFields,
				sortBy: "releaseDate",
				sortOrder: "desc",
				limit: 100,
			}),
		enabled: Boolean(personId),
		staleTime: 1000 * 60 * 60,
	});

export function useMetadataPerson(personId: string) {
	return useQuery(metadataPersonQueryOptions(personId));
}

export const metadataPopularQueryOptions = (limit = 10) =>
	queryOptions({
		queryKey: metadataKeys.popular(limit),
		queryFn: () =>
			reelvault.metadata.getAll({
				fields: metadataInfoFields,
				sortBy: "popularity",
				sortOrder: "desc",
				limit,
			}),
		staleTime: 1000 * 60 * 5,
	});

export function useMetadataPopular(limit = 10) {
	return useQuery(metadataPopularQueryOptions(limit));
}

export function useMetadataRecentlyAdded(limit = 10, type?: MetadataType, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: metadataKeys.recentlyAdded(limit, type),
		queryFn: () =>
			reelvault.metadata.getAll({
				fields: discoverCardFields,
				// Last file added, so a show with new episodes moves to the front.
				sortBy: "recentlyAdded",
				sortOrder: "desc",
				hasMediaFiles: true,
				limit,
				type,
			}),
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
		queryFn: () => reelvault.metadata.getAll({ metadataIds: ids.join(","), fields: metadataCardFields, limit: ids.length }),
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
