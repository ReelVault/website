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
import { seedMetadataStates, seedMetadataStatesForIds } from "./metadata-state";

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
		queryKey: metadataKeys.detailsViewScope(id, "core"),
		queryFn: () => reelvault.metadata.getDetailsView(id, { fields: detailsViewFields, include: coreSections }),
		staleTime: 30_000,
	});

const detailsSeasonsQueryOptions = (id: string) =>
	queryOptions({
		queryKey: metadataKeys.detailsViewScope(id, "seasons"),
		// This scope's consumers never read `metadata` — project it to the id only instead of re-shipping the full header row.
		queryFn: () => reelvault.metadata.getDetailsView(id, { fields: "id", include: seasonSections }),
		staleTime: 30_000,
	});

const detailsFilesQueryOptions = (id: string) =>
	queryOptions({
		queryKey: metadataKeys.detailsViewScope(id, "files"),
		// Same id-only projection as the seasons scope: consumers read `mediaFiles`/`userState`/`actions`, never `metadata`.
		queryFn: () => reelvault.metadata.getDetailsView(id, { fields: "id", include: fileSections }),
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
		// `getSimilar` carries no `state` yet, so queue its ids in the shared state batch
		// and seed the per-card caches (see metadata-state.ts).
		queryFn: async ({ client }) => {
			const page = await reelvault.metadata.getSimilar(metadataId, { fields: metadataCardFields });

			seedMetadataStatesForIds(
				client,
				page.data.map((item) => item.id),
			);

			return page;
		},
		enabled: (options?.enabled ?? true) && Boolean(metadataId),
		staleTime: 1000 * 60 * 60,
	});
}

export function useMetadataSimilarByActor(actorId?: string, options?: { enabled?: boolean }) {
	return useQuery({
		queryKey: metadataKeys.similarByActor(actorId),
		queryFn: async ({ client }) => {
			if (!actorId) return { data: [], total: 0, page: 1, limit: 0, totalPages: 0, hasMore: false };

			const page = await reelvault.metadata.getAll({
				castIds: actorId,
				fields: metadataCardFields,
				include: "state",
				sortBy: "castOrder",
				sortOrder: "asc",
			});
			seedMetadataStates(client, page.data);

			return page;
		},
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
		queryFn: async ({ client }) => {
			const page = await reelvault.metadata.getAll({
				collectionIds: collectionId,
				fields: metadataInfoFields,
				include: "state",
				sortBy,
				sortOrder,
			});
			seedMetadataStates(client, page.data);

			return page;
		},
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
		queryFn: async ({ client }) => {
			const page = await reelvault.metadata.getAll({
				personIds: personId,
				fields: metadataCardFields,
				include: "state",
				sortBy: "releaseDate",
				sortOrder: "desc",
				limit: 100,
			});
			seedMetadataStates(client, page.data);

			return page;
		},
		enabled: Boolean(personId),
		staleTime: 1000 * 60 * 60,
	});

export function useMetadataPerson(personId: string) {
	return useQuery(metadataPersonQueryOptions(personId));
}

export const metadataPopularQueryOptions = (limit = 10) =>
	queryOptions({
		queryKey: metadataKeys.popular(limit),
		queryFn: async ({ client }) => {
			const page = await reelvault.metadata.getAll({
				fields: metadataInfoFields,
				include: "state",
				sortBy: "popularity",
				sortOrder: "desc",
				limit,
			});
			seedMetadataStates(client, page.data);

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
		queryFn: async ({ client }) => {
			const page = await reelvault.metadata.getAll({
				fields: discoverCardFields,
				include: "state",
				// Last file added, so a show with new episodes moves to the front.
				sortBy: "recentlyAdded",
				sortOrder: "desc",
				hasMediaFiles: true,
				limit,
				type,
			});
			seedMetadataStates(client, page.data);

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
		queryFn: async ({ client }) => {
			const page = await reelvault.metadata.getAll({
				metadataIds: ids.join(","),
				fields: metadataCardFields,
				include: "state",
				limit: ids.length,
			});
			seedMetadataStates(client, page.data);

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
