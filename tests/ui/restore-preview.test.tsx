import { afterAll, describe, expect, mock, test } from "bun:test";
import type { AdminDatabaseRestorePreview } from "@reelvault/sdk/common";
import { render } from "@testing-library/react";
import { reelvault } from "@/client/client";
import { RestorePreviewDetails } from "@/pages/admin/database/components/restore-preview-dialog";
import { buildRestoreBody, type RemapRow, validateRemapRows } from "@/pages/admin/database/components/restore-preview-utils";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { translateByKey } from "@/utils/translate-error";
import { ensureDom, unregisterDom } from "./register-dom";

/** Restore request bodies, dry-run rendering, remap validation and stable error codes. */

ensureDom();
overwriteGetLocale(() => "en");

const originalFetch = globalThis.fetch;
const STREAM_WARNING = /2 active stream/;
const requests: Array<{ method: string; body: string }> = [];

globalThis.fetch = mock((_input: string | URL | Request, init?: RequestInit) => {
	requests.push({ method: init?.method ?? "GET", body: typeof init?.body === "string" ? init.body : "" });

	return Promise.resolve(
		new Response(JSON.stringify({ fileName: "backup.sqlite", applied: true }), {
			status: 200,
			headers: { "content-type": "application/json" },
		}),
	);
}) as unknown as typeof fetch;

afterAll(() => {
	globalThis.fetch = originalFetch;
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

const row = (id: string, from: string, to: string): RemapRow => ({ id, from, to });

describe("database restore preview", () => {
	test("preview and restore send the server's fileName, force and pathRemap shape", async () => {
		await reelvault.admin.previewDatabaseRestore({
			fileName: "backup.sqlite",
			pathRemap: [{ from: "/old", to: "/new" }],
		});
		await reelvault.admin.restoreDatabase("backup.sqlite", {
			force: true,
			pathRemap: [{ from: "/old", to: "/new" }],
		});

		expect(requests).toHaveLength(2);
		expect(requests[0]).toEqual({
			method: "POST",
			body: JSON.stringify({ fileName: "backup.sqlite", pathRemap: [{ from: "/old", to: "/new" }] }),
		});
		expect(JSON.parse(requests[1]?.body ?? "")).toEqual({
			fileName: "backup.sqlite",
			force: true,
			pathRemap: [{ from: "/old", to: "/new" }],
		});
	});

	test("rejects relative, traversal, identity, duplicate and overlapping roots", () => {
		const issues = validateRemapRows([
			row("valid", "/old/library", "/new/library"),
			row("empty", "", "/new"),
			row("traversal", "/old/../x", "/new"),
			row("relative", "old", "/new"),
			row("identity", "/same", "/same"),
			row("dup-from-a", "/dup", "/dst-a"),
			row("dup-from-b", "/dup", "/dst-b"),
			row("dup-to-a", "/shared-a", "/dup2"),
			row("dup-to-b", "/shared-b", "/dup2"),
			row("overlap-a", "/parent", "/target-a"),
			row("overlap-b", "/parent/child", "/target-b"),
		]);

		expect(issues.valid).toBeUndefined();
		expect(issues.empty).toBe("empty");
		expect(issues.traversal).toBe("traversal");
		expect(issues.relative).toBe("not_absolute");
		expect(issues.identity).toBe("identity");
		expect(issues["dup-from-a"]).toBe("duplicate_from");
		expect(issues["dup-to-b"]).toBe("duplicate_to");
		expect(issues["overlap-a"]).toBe("overlap");
	});

	test("builds a restore body from valid rows only and omits an empty remap", () => {
		expect(buildRestoreBody("backup.sqlite", [row("ok", "/old", "/new"), row("bad", "relative", "/new")], true)).toEqual({
			fileName: "backup.sqlite",
			force: true,
			pathRemap: [{ from: "/old", to: "/new" }],
		});
		expect(buildRestoreBody("backup.sqlite", [row("bad", "relative", "/new")])).toEqual({ fileName: "backup.sqlite" });
	});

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

	test("stable restore failures are translated", () => {
		expect(translateByKey("database.restore_invalid_manifest")).toBe("The backup manifest does not match the backup file.");
		expect(translateByKey("database.restore_newer_schema", { unknownTags: "m999" })).toContain("m999");
		expect(translateByKey("database.restore_insufficient_disk_space")).toBe("There is not enough disk space to stage the restore.");
		expect(translateByKey("database.backup_not_found")).toBe("The selected backup was not found.");
		expect(translateByKey("database.restore_invalid_path_mapping", { reason: "traversal", path: "/old/../x" })).toContain("/old/../x");
	});
});
