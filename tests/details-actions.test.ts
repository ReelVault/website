import { describe, expect, test } from "bun:test";
import type { ResourceActions } from "@reelvault/sdk";
import { buildMetadataCardMenuItems, type MetadataCardMenuState } from "../src/components/cards/metadata-card-menu-items";
import { actionDecision, actionReason, isActionAllowed } from "../src/utils/action-utils";

const ALLOWED: ResourceActions = {
	play: { allowed: true },
	download: { allowed: true },
	edit: { allowed: true },
	delete: { allowed: true },
	refresh: { allowed: true },
	identify: { allowed: true },
	manage: { allowed: true },
};

const REGULAR_USER: ResourceActions = {
	play: { allowed: false, reason: "play.no_files" },
	download: { allowed: false, reason: "download.disabled" },
	edit: { allowed: false, reason: "permission.denied" },
	delete: { allowed: false, reason: "permission.denied" },
	refresh: { allowed: false, reason: "permission.denied" },
	identify: { allowed: false, reason: "permission.denied" },
	manage: { allowed: false, reason: "permission.denied" },
};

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

describe("server-owned details actions", () => {
	test("an admin decision allows every details action", () => {
		for (const name of ["play", "download", "edit", "delete", "refresh", "identify", "manage"] as const) {
			expect(isActionAllowed(ALLOWED, name)).toBe(true);
		}
	});

	test("play is disabled with a translated reason when the title has no files", () => {
		const play = actionDecision(REGULAR_USER, "play");
		expect(play?.allowed).toBe(false);
		expect(actionReason(play)).toBe("No media files");
	});

	test("download is disabled with a translated reason when the capability is off", () => {
		const download = actionDecision(REGULAR_USER, "download");
		expect(download?.allowed).toBe(false);
		expect(actionReason(download)).toBe("Downloads are turned off on this server.");
	});

	test("edit and delete are hidden for a regular user", () => {
		expect(isActionAllowed(REGULAR_USER, "edit")).toBe(false);
		expect(isActionAllowed(REGULAR_USER, "delete")).toBe(false);
		expect(isActionAllowed(REGULAR_USER, "refresh")).toBe(false);
	});

	test("a missing action is never treated as allowed", () => {
		expect(isActionAllowed(undefined, "play")).toBe(false);
		expect(isActionAllowed({}, "download")).toBe(false);
		expect(actionDecision({}, "edit")).toBeUndefined();
	});
});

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
		const ids = buildMetadataCardMenuItems(cardState({ isWatched: true, onMarkWatched: () => {}, onMarkUnwatched: () => {} })).map(
			(item) => item.id,
		);
		expect(ids).toContain("mark-unwatched");
		expect(ids).not.toContain("mark-watched");
	});

	test("refresh alone does not reveal edit or identify", () => {
		const ids = buildMetadataCardMenuItems(cardState({ canRefresh: true })).map((item) => item.id);
		expect(ids).toContain("refresh-metadata");
		expect(ids).not.toContain("edit");
		expect(ids).not.toContain("identify");
	});
});
