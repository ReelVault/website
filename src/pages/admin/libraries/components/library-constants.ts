import type { MetadataStorageMode, TrickplayStorageMode } from "@reelvault/sdk";
import type { LibraryWithRelations } from "@reelvault/sdk/common";
import { m } from "@/paraglide/messages";
import { toSorted } from "@/utils/compat";

export interface PathField {
	id: string;
	value: string;
	metadataStorageMode?: MetadataStorageMode;
	trickplayStorageMode?: TrickplayStorageMode;
	trickplayAutoOnRefresh?: boolean;
	subtitleStorageMode?: TrickplayStorageMode;
}

let nextPathId = 0;

export const createPathField = (
	value = "",
	metadataStorageMode?: MetadataStorageMode,
	trickplayStorageMode?: TrickplayStorageMode,
	trickplayAutoOnRefresh?: boolean,
	subtitleStorageMode?: TrickplayStorageMode,
): PathField => ({
	id: `path-${nextPathId++}`,
	value,
	metadataStorageMode,
	trickplayStorageMode,
	trickplayAutoOnRefresh,
	subtitleStorageMode,
});

/** Sort the editable path fields A–Z without losing their ids or storage modes. */
export function sortPathFields(paths: readonly PathField[]): PathField[] {
	return toSorted(paths, (left, right) => left.value.localeCompare(right.value));
}

export const TRICKPLAY_STORAGE_LABELS: Record<string, string> = {
	get default() {
		return m.admin_libraries_default_server_mode();
	},
	get global() {
		return m.admin_libraries_trickplay_global();
	},
	get sidecar() {
		return m.admin_libraries_trickplay_sidecar();
	},
};

export const STORAGE_MODE_LABELS: Record<string, string> = {
	get default() {
		return m.admin_libraries_default_mode_per_config();
	},
	get database() {
		return m.admin_libraries_database_recommended();
	},
	get sidecar() {
		return m.admin_libraries_sidecar_mode();
	},
	get database_and_sidecar() {
		return m.admin_libraries_db_and_sidecar_mode();
	},
};

/** The name hint follows the library type; local videos are named from their folder. */
export function libraryNamePlaceholder(type: LibraryWithRelations["type"]): string {
	if (type === "movies") return m.admin_libraries_name_movies_placeholder();
	if (type === "tv_shows") return m.admin_libraries_name_series_placeholder();

	return m.admin_libraries_name_local_placeholder();
}
