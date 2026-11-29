import { useMutation, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { meRatingsKeys, metadataKeys } from "../utils/query-keys";

/** The slice of the details-view composite the optimistic update touches. */
interface DetailsViewUserState {
	userState?: { rating?: number | null; ratingValue?: number | null } | undefined;
}

/** The exact 0–10 score plus its server-derived like/dislike bucket. */
export interface UserRatingSelection {
	ratingValue: number;
	rating: number;
}

/**
 * User rating mutations. The current value comes from the details-view composite
 * (`userState.ratingValue`, with `rating` as the legacy bucket fallback).
 */
export function useUserRatingMutations(metadataId: string) {
	const queryClient = useQueryClient();
	const invalidate = async () => {
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: metadataKeys.detailsView(metadataId) }),
			queryClient.invalidateQueries({ queryKey: meRatingsKeys.all }),
		]);
	};

	// Optimistic: the stars react before the round-trip; the invalidated
	// composite (onSuccess) is the source of truth, a failure rolls back.
	const patchRating = async (rating: number | null, ratingValue: number | null) => {
		// An in-flight details refetch would otherwise land after the patch and undo it.
		await queryClient.cancelQueries({ queryKey: metadataKeys.detailsView(metadataId) });
		const previous = queryClient.getQueryData<DetailsViewUserState>(metadataKeys.detailsView(metadataId));
		if (!previous) return null;

		queryClient.setQueryData<DetailsViewUserState>(metadataKeys.detailsView(metadataId), {
			...previous,
			userState: { ...previous.userState, rating, ratingValue },
		});

		return previous;
	};

	const rateMutation = useMutation({
		mutationFn: (selection: UserRatingSelection) =>
			reelvault.me.rate({ metadataId, rating: selection.rating, ratingValue: selection.ratingValue }),
		onMutate: (selection) => patchRating(selection.rating, selection.ratingValue),
		onSuccess: async () => {
			await invalidate();
			toast.success(m.toast_rating_saved());
		},
		onError: (error, _selection, previous) => {
			if (previous) {
				queryClient.setQueryData(metadataKeys.detailsView(metadataId), previous);
			}

			toastError(m.toast_rating_save_failed(), error);
		},
	});
	const deleteMutation = useMutation({
		mutationFn: () => reelvault.me.deleteRating(metadataId),
		onMutate: () => patchRating(null, null),
		onSuccess: async () => {
			await invalidate();
			toast.success(m.toast_rating_removed());
		},
		onError: (error, _variables, previous) => {
			if (previous) {
				queryClient.setQueryData(metadataKeys.detailsView(metadataId), previous);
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
