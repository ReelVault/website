import { useMutation, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { adminMergeSplitApi, type MergeBody, type SplitBody } from "../admin-merge-split-api";
import { episodeKeys, mediaKeys, metadataKeys, seasonKeys } from "../utils/query-keys";

/** A merge or split rewrites titles, files and seasons, so the affected domains are refreshed after the write. */
export function useAdminMergeSplit(metadataId: string) {
	const queryClient = useQueryClient();
	const invalidateAffected = () =>
		Promise.all([
			queryClient.invalidateQueries({ queryKey: metadataKeys.all }),
			queryClient.invalidateQueries({ queryKey: mediaKeys.byMetadata(metadataId) }),
			queryClient.invalidateQueries({ queryKey: episodeKeys.byMetadata(metadataId) }),
			queryClient.invalidateQueries({ queryKey: seasonKeys.byMetadata(metadataId) }),
		]);

	const mergePreviewMutation = useMutation({
		mutationFn: (body: MergeBody) => adminMergeSplitApi.mergePreview(metadataId, body),
		onError: (error) => toastError(m.toast_admin_metadata_merge_preview_failed(), error),
	});

	const mergeMutation = useMutation({
		mutationFn: (body: MergeBody) => adminMergeSplitApi.merge(metadataId, body),
		onSuccess: async () => {
			toast.success(m.toast_admin_metadata_merge_done());
			await invalidateAffected();
		},
		onError: (error) => toastError(m.toast_admin_metadata_merge_failed(), error),
	});

	const splitPreviewMutation = useMutation({
		mutationFn: (body: SplitBody) => adminMergeSplitApi.splitPreview(metadataId, body),
		onError: (error) => toastError(m.toast_admin_metadata_split_preview_failed(), error),
	});

	const splitMutation = useMutation({
		mutationFn: (body: SplitBody) => adminMergeSplitApi.split(metadataId, body),
		onSuccess: async () => {
			toast.success(m.toast_admin_metadata_split_done());
			await invalidateAffected();
		},
		onError: (error) => toastError(m.toast_admin_metadata_split_failed(), error),
	});

	return { mergePreviewMutation, mergeMutation, splitPreviewMutation, splitMutation };
}
