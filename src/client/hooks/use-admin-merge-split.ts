import type { MetadataSplitBody } from "@reelvault/sdk/client";
import type { MetadataMergeBody } from "@reelvault/sdk/common";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { episodeKeys, mediaKeys, seasonKeys } from "../utils/query-keys";
import { invalidateMetadataEntities } from "./metadata-entity-refresh";

/**
 * A merge or split rewrites the involved titles, files and seasons, so those
 * titles' shapes refresh after the write — target, merge sources and split-off
 * titles by id, never the domain-wide metadata blast.
 */
export function useAdminMergeSplit(metadataId: string) {
	const queryClient = useQueryClient();
	const invalidateAffected = (metadataIds: readonly string[]) =>
		Promise.all([
			invalidateMetadataEntities(queryClient, metadataIds),
			...metadataIds.flatMap((id) => [
				queryClient.invalidateQueries({ queryKey: mediaKeys.byMetadata(id) }),
				queryClient.invalidateQueries({ queryKey: episodeKeys.byMetadata(id) }),
				queryClient.invalidateQueries({ queryKey: seasonKeys.byMetadata(id) }),
			]),
		]);

	const mergePreviewMutation = useMutation({
		mutationFn: (body: MetadataMergeBody) => reelvault.admin.previewMetadataMerge(metadataId, body),
		onError: (error) => toastError(m.toast_admin_metadata_merge_preview_failed(), error),
	});

	const mergeMutation = useMutation({
		mutationFn: (body: MetadataMergeBody) => reelvault.admin.mergeMetadata(metadataId, body),
		onSuccess: async (_data, body) => {
			toast.success(m.toast_admin_metadata_merge_done());
			await invalidateAffected([metadataId, ...body.sourceIds]);
		},
		onError: (error) => toastError(m.toast_admin_metadata_merge_failed(), error),
	});

	const splitPreviewMutation = useMutation({
		mutationFn: (body: MetadataSplitBody) => reelvault.admin.previewMetadataSplit(metadataId, body),
		onError: (error) => toastError(m.toast_admin_metadata_split_preview_failed(), error),
	});

	const splitMutation = useMutation({
		mutationFn: (body: MetadataSplitBody) => reelvault.admin.splitMetadata(metadataId, body),
		onSuccess: async (data) => {
			toast.success(m.toast_admin_metadata_split_done());
			await invalidateAffected([metadataId, ...data.newMetadataIds]);
		},
		onError: (error) => toastError(m.toast_admin_metadata_split_failed(), error),
	});

	return { mergePreviewMutation, mergeMutation, splitPreviewMutation, splitMutation };
}
