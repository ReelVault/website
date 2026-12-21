import { afterAll, describe, expect, mock, test } from "bun:test";

import { reelvault } from "@/client/client";
import { buildRestoreBody, newRemapRow, type RemapRow, validateRemapRows } from "@/pages/admin/database/components/restore-preview-utils";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { translateByKey } from "@/utils/translate-error";

/** Restore request bodies, dry-run rendering, remap validation and stable error codes. */

ensureDom();
overwriteGetLocale(() => "en");

const originalFetch = globalThis.fetch;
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

const row = (id: string, from: string, to: string): RemapRow => ({ id, from, to });

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Simulates a plain-HTTP LAN origin, where `crypto.randomUUID` is undefined but `getRandomValues` remains. */
function withoutRandomUuid(run: () => void): void {
	const original = Object.getOwnPropertyDescriptor(globalThis.crypto, "randomUUID");
	Object.defineProperty(globalThis.crypto, "randomUUID", { value: undefined, configurable: true, writable: true });
	try {
		run();
	} finally {
		if (original) Object.defineProperty(globalThis.crypto, "randomUUID", original);
		else Reflect.deleteProperty(globalThis.crypto, "randomUUID");
	}
}

describe("database restore preview", () => {
	test("preview and restore send the server's fileName, force and pathRemap shape", async () => {
		await reelvault.admin.database.previewRestore({
			fileName: "backup.sqlite",
			pathRemap: [{ from: "/old", to: "/new" }],
		});
		await reelvault.admin.database.restore("backup.sqlite", {
			force: true,
			pathRemap: [{ from: "/old", to: "/new" }],
		});

		expect(requests).toHaveLength(2);
		expect(requests[0]).toEqual({
			method: "POST",
			body: JSON.stringify({ fileName: "backup.sqlite", pathRemap: [{ from: "/old", to: "/new" }], dryRun: true }),
		});
		expect(JSON.parse(requests[1]?.body ?? "")).toEqual({
			fileName: "backup.sqlite",
			force: true,
			pathRemap: [{ from: "/old", to: "/new" }],
			dryRun: false,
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

	test("normalizes every separator in validation and sends the validated shape", () => {
		// Windows roots must have ALL separators normalized, not just the first
		// one, and the payload carries the same shape the validation approved.
		expect(buildRestoreBody("backup.sqlite", [row("win", "C:\\media\\filmy", "D:\\backup\\filmy\\")])).toEqual({
			fileName: "backup.sqlite",
			pathRemap: [{ from: "C:/media/filmy", to: "D:/backup/filmy" }],
		});
	});

	test("keeps drive and UNC roots intact instead of sending a relative path", () => {
		// A drive root validated as absolute must be SENT as `C:/`, not stripped
		// to `C:` — the server's normalizeRoot rejects `C:` as not absolute.
		expect(buildRestoreBody("backup.sqlite", [row("drive", "C:\\", "D:\\media\\")])).toEqual({
			fileName: "backup.sqlite",
			pathRemap: [{ from: "C:/", to: "D:/media" }],
		});
		expect(buildRestoreBody("backup.sqlite", [row("unc", "\\\\server\\share\\", "/mnt/share")])).toEqual({
			fileName: "backup.sqlite",
			pathRemap: [{ from: "//server/share", to: "/mnt/share" }],
		});
		// The same root spelled with either separator is still an identity remap.
		expect(validateRemapRows([row("same-root", "C:\\", "C:/")])["same-root"]).toBe("identity");
		// A drive root also overlaps the paths under it.
		const issues = validateRemapRows([row("root", "C:\\", "/dst-a"), row("child", "C:\\media", "/dst-b")]);
		expect(issues.root).toBe("overlap");
		expect(issues.child).toBe("overlap");
	});

	test("treats roots that differ only by separators as duplicates", () => {
		const issues = validateRemapRows([row("a", "/old\\library", "/new-a"), row("b", "/old/library/", "/new-b")]);

		expect(issues.a).toBe("duplicate_from");
		expect(issues.b).toBe("duplicate_from");
	});

	test("builds a restore body from valid rows only and omits an empty remap", () => {
		expect(buildRestoreBody("backup.sqlite", [row("ok", "/old", "/new"), row("bad", "relative", "/new")], true)).toEqual({
			fileName: "backup.sqlite",
			force: true,
			pathRemap: [{ from: "/old", to: "/new" }],
		});
		expect(buildRestoreBody("backup.sqlite", [row("bad", "relative", "/new")])).toEqual({ fileName: "backup.sqlite" });
	});

	test("new remap rows get a v4 id even without crypto.randomUUID (plain-HTTP LAN)", () => {
		withoutRandomUuid(() => {
			const first = newRemapRow();
			const second = newRemapRow();

			expect(first.id).toMatch(UUID_V4);
			expect(first.from).toBe("");
			expect(first.to).toBe("");
			expect(second.id).toMatch(UUID_V4);
			expect(second.id).not.toBe(first.id);
		});
		expect(typeof globalThis.crypto.randomUUID).toBe("function");
	});

	test("stable restore failures are translated", () => {
		expect(translateByKey("database.restore_invalid_manifest")).toBe("The backup manifest does not match the backup file.");
		expect(translateByKey("database.restore_newer_schema", { unknownTags: "m999" })).toContain("m999");
		expect(translateByKey("database.restore_insufficient_disk_space")).toBe("There is not enough disk space to stage the restore.");
		expect(translateByKey("database.backup_not_found")).toBe("The selected backup was not found.");
		expect(translateByKey("database.restore_invalid_path_mapping", { reason: "traversal", path: "/old/../x" })).toContain("/old/../x");
	});
});
