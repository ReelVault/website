import { queryOptions, useQuery } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { reelvault } from "../client";
import { personDetailsFields } from "../utils/fields";
import { adminKeys, metadataKeys, personKeys } from "../utils/query-keys";
import { useBulkRefresh } from "./use-bulk-refresh";
import { useEntityRefreshMutation } from "./use-entity-refresh";
import { metadataPersonQueryOptions, useMetadataPerson } from "./use-metadata-queries";

export const personQueryOptions = (personId: string) =>
	queryOptions({
		queryKey: personKeys.detail(personId),
		queryFn: () => reelvault.people.getById(personId, { fields: personDetailsFields, include: ["image"] }),
		staleTime: 1000 * 60 * 120,
	});

export const personMetadataQueryOptions = metadataPersonQueryOptions;

export function usePersonData(personId: string) {
	const personQuery = useQuery(personQueryOptions(personId));

	const personMetadataQuery = useMetadataPerson(personId);

	return {
		personData: personQuery.data,
		personMetadataList: personMetadataQuery.data?.data ?? [],
		isLoading: personQuery.isLoading || personMetadataQuery.isLoading,
		isPersonLoading: personQuery.isLoading,
		isMetadataLoading: personMetadataQuery.isLoading,
		error: personQuery.error ?? personMetadataQuery.error,
		personError: personQuery.error,
		metadataError: personMetadataQuery.error,
		hasMetadataData: personMetadataQuery.data !== undefined,
		refetch: async () => {
			await Promise.all([personQuery.refetch(), personMetadataQuery.refetch()]);
		},
	};
}

export function useRefreshPerson() {
	return useEntityRefreshMutation({
		mutationFn: (personId: string) => reelvault.people.refresh(personId),
		// One person's refresh touches only their detail, their titles list and
		// the admin people list — not every cached title/cast in the app.
		invalidationKeys: (personId) => [personKeys.detail(personId), metadataKeys.person(personId), adminKeys.people()],
		successMessage: m.toast_person_refreshed(),
		errorMessage: m.toast_person_refresh_failed(),
	});
}

/**
 * Refreshes the selected people, in requests of up to 50 ids. A bulk refresh
 * changes cast imagery across many titles by definition, so the wider
 * invalidation stays here (unlike the single-person refresh above).
 */
export function useBulkRefreshPeople() {
	return useBulkRefresh({
		send: (personIds) => reelvault.people.bulkRefresh(personIds),
		invalidationKeys: [personKeys.all, metadataKeys.all, adminKeys.people()],
		successMessage: (count) => m.admin_bulk_people_refreshed({ count }),
	});
}

export function useRefreshPersonImage() {
	return useEntityRefreshMutation({
		mutationFn: (personId: string) => reelvault.people.refreshImage(personId),
		invalidationKeys: (personId) => [personKeys.detail(personId), metadataKeys.person(personId), adminKeys.people()],
		successMessage: m.toast_person_photo_forced(),
		errorMessage: m.toast_person_photo_failed(),
	});
}
