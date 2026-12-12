import type { QueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { metadataKeys } from "../utils/query-keys";

/**
 * Per-title refresh actions. Kept apart from `use-admin-metadata` so user-facing
 * title cards can load them on click instead of pulling the admin hook graph
 * (and its base-ui controls) into every poster grid.
 */

function invalidateEntity(queryClient: QueryClient, metadataId: string): Promise<unknown[]> {
	// The refresh job runs server-side async — revalidating the entity's own
	// queries plus the admin list is enough; blasting metadataKeys.all would
	// refetch every library grid/rail/collection in the cache for data that
	// isn't updated yet anyway.
	return Promise.all([
		queryClient.invalidateQueries({ queryKey: metadataKeys.byId(metadataId) }),
		queryClient.invalidateQueries({ queryKey: metadataKeys.detailsView(metadataId) }),
		queryClient.invalidateQueries({ queryKey: metadataKeys.cast(metadataId) }),
		queryClient.invalidateQueries({ queryKey: metadataKeys.adminAll() }),
	]);
}

export async function refreshMetadataEntity(queryClient: QueryClient, metadataId: string): Promise<void> {
	try {
		await reelvault.admin.refreshMetadata(metadataId);
	} catch (error) {
		toastError(m.toast_metadata_refresh_schedule_failed(), error);

		return;
	}

	toast.success(m.toast_metadata_refresh_scheduled());
	await invalidateEntity(queryClient, metadataId);
}

export async function refreshMetadataImagesEntity(queryClient: QueryClient, metadataId: string): Promise<void> {
	try {
		await reelvault.metadata.refreshImages(metadataId, { force: true });
	} catch (error) {
		toastError(m.toast_artwork_fetch_failed(), error);

		return;
	}

	toast.success(m.hooks_artwork_force_fetched());
	await invalidateEntity(queryClient, metadataId);
}
