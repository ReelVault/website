import { useQueryClient } from "@tanstack/react-query";
import { detach } from "@/lib/detach";

/**
 * User-facing refresh actions for one title. The implementation (and its admin
 * hook graph) is only fetched when someone actually invokes an action, so
 * title grids and details pages don't load it on mount.
 */
export function useLazyMetadataRefresh(metadataId: string) {
	const queryClient = useQueryClient();

	const refreshMetadata = () =>
		detach(async () => {
			const { refreshMetadataEntity } = await import("./metadata-entity-refresh");
			await refreshMetadataEntity(queryClient, metadataId);
		});

	const refreshImages = () =>
		detach(async () => {
			const { refreshMetadataImagesEntity } = await import("./metadata-entity-refresh");
			await refreshMetadataImagesEntity(queryClient, metadataId);
		});

	return { refreshMetadata, refreshImages };
}
