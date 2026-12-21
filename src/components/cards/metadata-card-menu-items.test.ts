import { describe, expect, test } from "bun:test";

import { buildMetadataCardMenuItems, type MetadataCardMenuState } from "@/components/cards/metadata-card-menu-items";

function cardState(overrides: Partial<MetadataCardMenuState> = {}): MetadataCardMenuState {
	return {
		title: "Example",
		metadataId: "title-1",
		onAddToWatchlist: () => undefined,
		onCopyLink: () => undefined,
		onCopyId: () => undefined,
		onOpenFileDetails: () => undefined,
		onOpenIdentify: () => undefined,
		onRefreshMetadata: () => undefined,
		onRefreshImages: () => undefined,
		...overrides,
	};
}

describe("metadata card menu permissions", () => {
	test("a regular user sees only the self-service items, with no role-derived admin section", () => {
		const ids = buildMetadataCardMenuItems(cardState()).map((item) => item.id);
		expect(ids).toEqual(["details", "details-new-tab", "watchlist", "copy-link", "file-info"]);
	});

	test("metadata.edit and metadata.refresh reveal the management items", () => {
		const ids = buildMetadataCardMenuItems(cardState({ canEdit: true, canRefresh: true })).map((item) => item.id);
		expect(ids).toContain("edit");
		expect(ids).toContain("identify");
		expect(ids).toContain("refresh-metadata");
		expect(ids).toContain("refresh-images");
		expect(ids).toContain("copy-id");
	});

	test("a watched title offers mark as unwatched instead of mark as watched", () => {
		const ids = buildMetadataCardMenuItems(
			cardState({ isWatched: true, onMarkWatched: () => undefined, onMarkUnwatched: () => undefined }),
		).map((item) => item.id);
		expect(ids).toContain("mark-unwatched");
		expect(ids).not.toContain("mark-watched");
	});

	test("a running artwork refresh disables only the refresh-images item", () => {
		const items = buildMetadataCardMenuItems(cardState({ canRefresh: true, isRefreshingImages: true }));
		const refreshImages = items.find((item) => item.id === "refresh-images");
		const refreshMetadata = items.find((item) => item.id === "refresh-metadata");

		expect(refreshImages?.disabled).toBe(true);
		expect(refreshMetadata?.disabled).toBeUndefined();
	});

	test("a running metadata refresh disables only the refresh-metadata item", () => {
		const items = buildMetadataCardMenuItems(cardState({ canRefresh: true, isRefreshingMetadata: true }));
		const refreshImages = items.find((item) => item.id === "refresh-images");
		const refreshMetadata = items.find((item) => item.id === "refresh-metadata");

		expect(refreshMetadata?.disabled).toBe(true);
		expect(refreshImages?.disabled).toBe(false);
	});

	test("refresh alone does not reveal edit or identify", () => {
		const ids = buildMetadataCardMenuItems(cardState({ canRefresh: true })).map((item) => item.id);
		expect(ids).toContain("refresh-metadata");
		expect(ids).not.toContain("edit");
		expect(ids).not.toContain("identify");
	});
});
