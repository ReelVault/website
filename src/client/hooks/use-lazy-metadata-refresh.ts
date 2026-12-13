import { useQueryClient } from "@tanstack/react-query";
import { detach } from "@/lib/detach";

// Module scope keeps the dynamic import out of the compiled hook graph while
// still deferring the admin refresh module until an action is invoked.
const loadRefreshHelpers = () => import("./metadata-entity-refresh");

/** Fetches the helper module on menu-item intent (hover/focus) so the click does not pay the import before any feedback. */
const warmRefresh = () => detach(loadRefreshHelpers());

/**
 * User-facing refresh actions for one title. The implementation (and its admin
 * hook graph) is only fetched when someone actually invokes an action, so
 * title grids and details pages don't load it on mount.
 */
export function useLazyMetadataRefresh(metadataId: string) {
	const queryClient = useQueryClient();

	const refreshMetadata = () =>
		detach(async () => {
			const { refreshMetadataEntity } = await loadRefreshHelpers();
			await refreshMetadataEntity(queryClient, metadataId);
		});

	const refreshImages = () =>
		detach(async () => {
			const { refreshMetadataImagesEntity } = await loadRefreshHelpers();
			await refreshMetadataImagesEntity(queryClient, metadataId);
		});

	return { refreshMetadata, refreshImages, warmRefresh };
}
