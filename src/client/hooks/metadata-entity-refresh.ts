import type { QueryClient } from "@tanstack/react-query";
import { m } from "@/paraglide/messages";
import { toast } from "@/utils/toast-facade";
import { toastError } from "@/utils/toast-utils";
import { reelvault } from "../client";
import { mePlaybackKeys, metadataKeys } from "../utils/query-keys";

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
		queryClient.invalidateQueries({ queryKey: metadataKeys.details(metadataId) }),
		queryClient.invalidateQueries({ queryKey: metadataKeys.cast(metadataId) }),
		queryClient.invalidateQueries({ queryKey: metadataKeys.adminAll() }),
	]);
}

/**
 * Synchronous per-title invalidation for writes that already landed (editor
 * save/delete, merge, split): every cached query whose key carries one of the
 * ids as a segment — byId/details/cast/related/person/collection shapes, the
 * admin editor, and cross-domain keys keyed by the title — plus the shared
 * card-state batch entry and the admin list. Poster-card sets carry their ids as one array segment
 * (`metadataKeys.cards`), so array segments match element-wise too. Untouched
 * titles and domain-wide lists are left alone, unlike a `metadataKeys.all`
 * blast. List queries keyed by a library/filter object do not carry the id as
 * a segment and refresh on their own staleTime instead.
 */
export function invalidateMetadataEntities(queryClient: QueryClient, metadataIds: readonly string[]): Promise<unknown[]> {
	const ids = new Set(metadataIds);
	const carriesId = (part: unknown): boolean =>
		typeof part === "string" ? ids.has(part) : Array.isArray(part) && part.some((entry) => typeof entry === "string" && ids.has(entry));

	return Promise.all([
		queryClient.invalidateQueries({
			predicate: (query) => query.queryKey.some(carriesId),
		}),
		// Card profile state lives in the one shared batch entry (no per-title
		// key segment to match), so it invalidates explicitly; its single
		// refetch refreshes every mounted card at once.
		queryClient.invalidateQueries({ queryKey: mePlaybackKeys.titleStates() }),
		queryClient.invalidateQueries({ queryKey: metadataKeys.adminAll() }),
	]);
}

export async function refreshMetadataEntity(queryClient: QueryClient, metadataId: string): Promise<void> {
	try {
		await reelvault.admin.sidecars.refreshMetadata(metadataId);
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
