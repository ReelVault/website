import type { MetadataImageOption, UpdateMetadata } from "@reelvault/sdk";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { MetadataEditorRow } from "@/pages/admin/metadata/$id/_components/types";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";

import { reelvault } from "../client";
import { purgeMetadataCaches } from "../utils/purge-metadata-caches";
import { metadataKeys } from "../utils/query-keys";
import { invalidateMetadataEntities } from "./metadata-entity-refresh";
import { useRefreshMetadata, useRefreshMetadataImages } from "./use-admin-metadata";

export function useAdminMetadataEditor(metadataId: string, onDeleted: () => void) {
	const queryClient = useQueryClient();
	const metadataQuery = useQuery({
		queryKey: metadataKeys.adminEditor(metadataId),
		enabled: Boolean(metadataId),
		// The editor draws these relations; 1.7 returns them only when included.
		queryFn: async (): Promise<MetadataEditorRow> =>
			await reelvault.metadata.get(metadataId, {
				include: ["images", "genres", "cast", "crew", "companies", "keywords", "collections", "rating", "externalIds", "configuration"],
			}),
		staleTime: 300_000,
	});
	// One title's edits invalidate only that title's cached shapes (plus the
	// admin list) — see invalidateMetadataEntities. Other titles' grids/rails
	// keep their own staleTime instead of refetching on every editor save.
	const invalidateMetadata = () => invalidateMetadataEntities(queryClient, [metadataId]);
	const updateMutation = useMutation({
		mutationFn: (body: UpdateMetadata) => reelvault.metadata.update(metadataId, body),
		onSuccess: async () => {
			await invalidateMetadata();
			toast.success(m.toast_metadata_saved());
		},
		onError: (error) => toastError(m.toast_metadata_save_failed(), error),
	});
	const deleteMutation = useMutation({
		mutationFn: () => reelvault.metadata.delete(metadataId),
		onSuccess: async () => {
			purgeMetadataCaches(queryClient, metadataId);
			queryClient.removeQueries({ queryKey: metadataKeys.adminEditor(metadataId) });
			await invalidateMetadata();
			toast.success(m.toast_metadata_deleted_editor());
			onDeleted();
		},
		onError: (error) => {
			console.error("Failed to delete metadata", error);
			toastError(m.toast_metadata_delete_failed(), error);
		},
	});
	const refreshImagesMutationRaw = useRefreshMetadataImages();
	const refreshMutationRaw = useRefreshMetadata();
	const refreshImagesMutation = { ...refreshImagesMutationRaw, mutate: () => refreshImagesMutationRaw.mutate(metadataId) };
	const refreshMutation = { ...refreshMutationRaw, mutate: () => refreshMutationRaw.mutate(metadataId) };
	const deleteImageMutation = useMutation({
		mutationFn: (imageId: string) => reelvault.images.delete(imageId),
		onSuccess: async () => {
			await invalidateMetadata();
			toast.success(m.toast_artwork_deleted());
		},
		onError: (error) => toastError(m.toast_artwork_delete_failed(), error),
	});

	return {
		metadataQuery,
		updateMutation,
		deleteMutation,
		refreshMutation,
		refreshImagesMutation,
		deleteImageMutation,
	};
}

/**
 * Artwork mutations for one image type. Selecting a provider image does not notify on its own:
 * the artwork page stages choices and its Save action awaits `selectMutation.mutateAsync`, then
 * shows the success toast. Uploads apply immediately and call `onUploaded`.
 */
export function useMetadataArtwork(metadataId: string, type: MetadataImageOption["type"], open: boolean, onUploaded: () => void) {
	const queryClient = useQueryClient();
	const optionsQuery = useQuery({
		queryKey: metadataKeys.imageOptions(metadataId, type),
		enabled: open,
		queryFn: () => reelvault.metadata.listImageCandidates(metadataId),
		staleTime: 600_000,
	});
	const selectMutation = useMutation({
		mutationFn: (option: MetadataImageOption) =>
			reelvault.metadata.selectImage(metadataId, { providerId: option.providerId, type: option.type, url: option.url }),
		onSuccess: async () => {
			await Promise.all([
				queryClient.refetchQueries({ queryKey: metadataKeys.adminEditor(metadataId), type: "active" }),
				queryClient.invalidateQueries({ queryKey: metadataKeys.byId(metadataId) }),
			]);
		},
		onError: (error) => toastError(m.toast_artwork_download_failed(), error),
	});
	const uploadMutation = useMutation({
		mutationFn: ({ type: imageType, file }: { type: MetadataImageOption["type"]; file: Blob }) =>
			reelvault.metadata.uploadImage(metadataId, imageType, file),
		onSuccess: async () => {
			await Promise.all([
				queryClient.refetchQueries({ queryKey: metadataKeys.adminEditor(metadataId), type: "active" }),
				queryClient.invalidateQueries({ queryKey: metadataKeys.byId(metadataId) }),
			]);
			toast.success(m.toast_artwork_uploaded());
			onUploaded();
		},
		onError: (error) => toastError(m.toast_artwork_upload_failed(), error),
	});

	return { optionsQuery, selectMutation, uploadMutation };
}
