import type { AddTitleHistoryEntry, TitleHistoryResponse } from "@reelvault/sdk";
import { type QueryClient, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { mePlaybackKeys, metadataKeys, titleHistoryKeys } from "../utils/query-keys";

const HISTORY_PAGE_LIMIT = 20;

/** One bounded page at a time: counts and ordering come from the server, never from the browser. */
export function titleHistoryInfiniteQueryOptions(metadataId: string) {
	return {
		queryKey: titleHistoryKeys.forTitle(metadataId),
		queryFn: ({ pageParam }: { pageParam: number }): Promise<TitleHistoryResponse> =>
			reelvault.me.listTitleHistory(metadataId, {
				page: pageParam,
				limit: HISTORY_PAGE_LIMIT,
				includeEpisodes: true,
			}),
		initialPageParam: 1,
		getNextPageParam: (lastPage: TitleHistoryResponse) => (lastPage.hasMore ? lastPage.page + 1 : undefined),
		staleTime: 60_000,
	};
}

export function useTitleHistory(metadataId: string) {
	return useInfiniteQuery({
		...titleHistoryInfiniteQueryOptions(metadataId),
		enabled: Boolean(metadataId),
	});
}

async function invalidateTitleState(queryClient: QueryClient, metadataId: string): Promise<void> {
	await Promise.all([
		queryClient.invalidateQueries({ queryKey: titleHistoryKeys.forTitle(metadataId) }),
		// A recorded/removed viewing changes the title's watch state (hero `state`) and its playback progress.
		queryClient.invalidateQueries({ queryKey: metadataKeys.details(metadataId) }),
		queryClient.invalidateQueries({ queryKey: mePlaybackKeys.progress(metadataId) }),
	]);
}

export function useAddTitleHistory(metadataId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (body: AddTitleHistoryEntry) => reelvault.me.addTitleViewing(metadataId, body),
		onSuccess: async () => {
			await invalidateTitleState(queryClient, metadataId);
		},
		onError: (error) => toastError(m.web_title_history_add_failed(), error),
	});
}

export function useDeleteTitleHistory(metadataId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (historyId: string) => reelvault.me.deleteWatchedHistoryEntry(historyId),
		onSuccess: async () => {
			await invalidateTitleState(queryClient, metadataId);
		},
		onError: (error) => toastError(m.web_title_history_remove_failed(), error),
	});
}
