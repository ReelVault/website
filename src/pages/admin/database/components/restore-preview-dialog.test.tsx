import { afterAll, describe, expect, test } from "bun:test";

import type { AdminDatabaseRestorePreview } from "@reelvault/sdk/common";
import { render, waitFor, within } from "@testing-library/react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Restore request bodies, dry-run rendering, remap validation and stable error codes. */

ensureDom();
overwriteGetLocale(() => "en");

const STREAM_WARNING = /2 active stream/;
const RESTART_WARNING = /restarts the server/i;
const LOST_DATA_WARNING = /lost/i;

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
	test("the restore dialog warns about the server restart and data newer than the backup", async () => {
		const { RestorePreviewDialog } = await import("@/pages/admin/database/components/restore-preview-dialog");
		const mutation = {
			data: { ...preview, confirmToken: "confirm-1", expiresAt: "2026-12-19T12:00:00.000Z", operationId: "op-1" },
			isPending: false,
			mutate: () => undefined,
			reset: () => undefined,
		};
		const view = render(
			<RestorePreviewDialog
				open
				onOpenChange={() => undefined}
				fileName="backup.sqlite"
				previewMutation={mutation as never}
				onRestore={() => Promise.resolve()}
				restorePending={false}
			/>,
		);

		await waitFor(() => expect(within(view.baseElement).getByRole("dialog")).toBeTruthy());
		const dialog = within(view.baseElement).getByRole("dialog");
		expect(within(dialog).getByText(RESTART_WARNING)).toBeTruthy();
		expect(within(dialog).getByText(LOST_DATA_WARNING)).toBeTruthy();
	});

	test("renders migration direction, counts, disk, stream block and the remap plan", async () => {
		const { RestorePreviewDetails } = await import("@/pages/admin/database/components/restore-preview-dialog");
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
