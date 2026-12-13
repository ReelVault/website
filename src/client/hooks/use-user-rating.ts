import type { PaginatedResponse, UserRating } from "@reelvault/sdk";
import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { meRatingsKeys } from "../utils/query-keys";

type RatingPage = PaginatedResponse<UserRating>;

/** The 0–2 bucket (0 = disliked, 1 = liked, 2 = loved) — the only user rating. */
export type UserRatingSelection = UserRating["rating"];

/** The one-row query behind the details rating widget: the viewer's rating of this title, if any. */
export const userRatingParams = (metadataId: string) => ({ metadataId, limit: 1 }) as const;

export const userRatingQueryOptions = (metadataId: string) =>
	queryOptions({
		queryKey: meRatingsKeys.list(userRatingParams(metadataId)),
		queryFn: async (): Promise<RatingPage> => await reelvault.me.getRatings(userRatingParams(metadataId)),
		enabled: Boolean(metadataId),
		staleTime: 60_000,
	});

/** The viewer's current rating of a title: the 0–2 bucket, or `null` when unrated. */
export function useUserRating(metadataId: string) {
	const query = useQuery(userRatingQueryOptions(metadataId));
	const row = query.data?.data[0];

	return {
		...query,
		rating: row?.rating ?? null,
	};
}

/**
 * User rating mutations. The current value comes from the viewer's own rating row
 * (`GET /me/ratings?metadataId=…`); the server's answer on success is the source of truth.
 */
export function useUserRatingMutations(metadataId: string) {
	const queryClient = useQueryClient();
	const queryKey = userRatingQueryOptions(metadataId).queryKey;
	const invalidate = async () => {
		await queryClient.invalidateQueries({ queryKey: meRatingsKeys.all });
	};

	// Optimistic: the buttons react before the round-trip; the invalidated ratings list
	// (onSuccess) is the source of truth, a failure rolls back.
	const patchRating = async (rating: number | null) => {
		await queryClient.cancelQueries({ queryKey });
		const previous = queryClient.getQueryData<RatingPage>(queryKey);
		if (!previous) return null;

		queryClient.setQueryData<RatingPage>(queryKey, (current) => {
			if (!current) return current;
			const [row, ...rest] = current.data;
			if (!row) return current;
			// Clearing removes the row outright; rating sets the bucket.
			if (rating === null) return { ...current, data: rest };

			return { ...current, data: [{ ...row, rating }, ...rest] };
		});

		return previous;
	};

	const rateMutation = useMutation({
		mutationFn: (rating: UserRatingSelection) => reelvault.me.rate(metadataId, { rating }),
		onMutate: (rating) => patchRating(rating),
		onSuccess: async () => {
			await invalidate();
			toast.success(m.toast_rating_saved());
		},
		onError: (error, _selection, previous) => {
			if (previous) {
				queryClient.setQueryData(queryKey, previous);
			}

			toastError(m.toast_rating_save_failed(), error);
		},
	});
	const deleteMutation = useMutation({
		mutationFn: () => reelvault.me.deleteRating(metadataId),
		onMutate: () => patchRating(null),
		onSuccess: async () => {
			await invalidate();
			toast.success(m.toast_rating_removed());
		},
		onError: (error, _variables, previous) => {
			if (previous) {
				queryClient.setQueryData(queryKey, previous);
			}

			toastError(m.toast_rating_delete_failed(), error);
		},
	});

	return {
		rate: rateMutation.mutateAsync,
		removeRating: deleteMutation.mutateAsync,
		isSaving: rateMutation.isPending || deleteMutation.isPending,
	};
}
