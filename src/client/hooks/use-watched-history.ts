import { infiniteQueryOptions, useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { watchedHistoryFields } from "../utils/fields";
import { seasonKeys, watchedHistoryKeys } from "../utils/query-keys";

/** One cursor page at a time; `limit` is the page size, so a one-page preview never asks for the next page. */
export const watchedHistoryQueryOptions = (limit = 100) =>
	infiniteQueryOptions({
		queryKey: watchedHistoryKeys.list(limit),
		initialPageParam: undefined as string | undefined,
		queryFn: ({ pageParam }) =>
			reelvault.me.listWatchedHistory({
				limit,
				...(pageParam === undefined ? {} : { cursor: pageParam }),
				fields: watchedHistoryFields,
				include: ["metadata", "backdrop", "episode", "season"],
			}),
		getNextPageParam: (lastPage) => lastPage.nextCursor,
		staleTime: 60_000,
	});

export function useWatchedHistory() {
	const queryClient = useQueryClient();

	const { data, isLoading, error, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery(
		watchedHistoryQueryOptions(100),
	);

	const clearMutation = useMutation({
		mutationFn: () => reelvault.me.clearWatchedHistory(),
		onSuccess: async () => {
			// Clearing watch state also moves the per-season watched counts.
			await Promise.all([
				queryClient.invalidateQueries({ queryKey: watchedHistoryKeys.listAll() }),
				queryClient.invalidateQueries({ queryKey: seasonKeys.progressAll() }),
			]);
		},
		onError: (err) => toastError(m.user_failed_to_clear_history(), err),
	});

	return {
		history: data?.pages.flatMap((page) => page.data) ?? [],
		total: data?.pages[0]?.total ?? 0,
		hasData: data !== undefined,
		isLoading,
		error,
		refetch,
		hasNextPage,
		isFetchingNextPage,
		fetchNextPage,
		clearHistory: clearMutation.mutateAsync,
		isClearing: clearMutation.isPending,
	};
}
