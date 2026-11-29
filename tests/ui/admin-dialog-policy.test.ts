import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Admin dialogs are reserved for short confirmations. Large create/edit flows
 * belong on pages or inline panels; this guard stops a dialog from creeping back
 * into the admin area without a deliberate decision and a test update.
 */
const ADMIN_PAGES = join(import.meta.dir, "../../src/pages/admin");
const ALLOWED = new Set([
	"database/components/restore-preview-dialog.tsx",
	"users/components/ban-user-dialog.tsx",
	"users/components/delete-user-dialog.tsx",
	"worker/components/purge-history-dialog.tsx",
	"updates/components/update-stream-block-dialog.tsx",
]);
const DIALOG_MARKERS = ["<Dialog", "<FullscreenDialog"];

function adminSources(directory: string): string[] {
	const entries = readdirSync(directory, { withFileTypes: true });
	const files: string[] = [];
	for (const entry of entries) {
		const path = join(directory, entry.name);
		if (entry.isDirectory()) files.push(...adminSources(path));
		else if (entry.name.endsWith(".tsx")) files.push(path);
	}

	return files;
}

test("admin dialogs are limited to confirmation flows", () => {
	const offenders: string[] = [];
	for (const path of adminSources(ADMIN_PAGES)) {
		const relativePath = relative(ADMIN_PAGES, path).replaceAll("\\", "/");
		if (ALLOWED.has(relativePath)) continue;

		const source = readFileSync(path, "utf8");
		if (DIALOG_MARKERS.some((marker) => source.includes(marker))) offenders.push(relativePath);
	}

	expect(offenders).toEqual([]);
});

test("the allowlisted admin dialogs still exist and contain a confirmation", () => {
	for (const relativePath of ALLOWED) {
		const source = readFileSync(join(ADMIN_PAGES, relativePath), "utf8");
		expect(source.includes("<Dialog") || source.includes("StreamBlockDialog")).toBe(true);
	}
});
