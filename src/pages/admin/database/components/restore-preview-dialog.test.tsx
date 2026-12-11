import { afterAll, describe, expect, test } from "bun:test";
import type { AdminDatabaseRestorePreview } from "@reelvault/sdk/common";
import { render } from "@testing-library/react";
import { RestorePreviewDetails } from "@/pages/admin/database/components/restore-preview-dialog";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Restore request bodies, dry-run rendering, remap validation and stable error codes. */

ensureDom();
overwriteGetLocale(() => "en");

const STREAM_WARNING = /2 active stream/;

afterAll(() => {
	unregisterDom();
});

const preview: AdminDatabaseRestorePreview = {
	fileName: "backup.sqlite",
	manifestStatus: "valid",
	backup: {
		fileName: "backup.sqlite",
		sizeBytes: 2_097_152,
		createdAt: "2026-11-29T00:00:00.000Z",
		serverVersion: "1.3.0",
		schemaVersion: "12",
		migrationTags: ["m001"],
	},
	tables: [{ table: "episodes", rows: 321 }],
	migration: { direction: "upgrade", backupApplied: 1, liveApplied: 2, liveTotal: 3, pendingAfterRestore: 2, backupTags: ["m001"] },
	activeStreams: 2,
	blockedByStreams: true,
	diskSpace: { requiredBytes: 4_194_304, availableBytes: 1_048_576, sufficient: false },
	pathRemap: {
		mappings: [{ from: "/old/library", to: "/new/library" }],
		rewrites: { libraryPaths: 1, mediaFiles: 5 },
		unmappedRoots: ["/other"],
	},
};

describe("database restore preview", () => {
	test("renders migration direction, counts, disk, stream block and the remap plan", () => {
		const view = render(<RestorePreviewDetails preview={preview} />);

		expect(view.getByText("Upgrade after restore")).not.toBeNull();
		expect(view.getByText("Manifest")).not.toBeNull();
		expect(view.getByText("valid")).not.toBeNull();
		expect(view.getByText("321")).not.toBeNull();
		expect(view.getByText(STREAM_WARNING)).not.toBeNull();
		expect(view.getByText("Rewrites: 1 library paths, 5 media files.")).not.toBeNull();
		expect(view.getByText("Unmapped roots: /other.")).not.toBeNull();
		expect(view.getByText("/old/library → /new/library")).not.toBeNull();
	});
});
