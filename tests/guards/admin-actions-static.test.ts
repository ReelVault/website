import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The admin pages migrated to server-owned decisions must not fall back to a
 * browser-side role check. A `role === "admin"` comparison here would reintroduce
 * exactly the policy the DTO actions replaced.
 */

const SRC = join(import.meta.dir, "..", "..", "src");
const read = (file: string) => readFileSync(join(SRC, file), "utf8");

const MIGRATED_FILES = [
	"pages/admin/_components/action-decision.tsx",
	"pages/admin/users/users-page.tsx",
	"pages/admin/users/user-account-actions.ts",
	"pages/admin/users/user-role.ts",
	"pages/admin/users/components/user-item-parts.tsx",
	"pages/admin/users/components/user-table.tsx",
	"pages/admin/users/$id/page.tsx",
	"pages/admin/users/$id/sections/user-account-header.tsx",
	"pages/admin/users/$id/sections/user-management-card.tsx",
	"pages/admin/plugins/plugins-page.tsx",
	"pages/admin/plugins/plugin-catalog-actions.ts",
	"pages/admin/plugins/components/plugin-card.tsx",
	"pages/admin/plugins/components/plugin-catalog-card.tsx",
	"pages/admin/plugins/components/plugin-catalog-detail.tsx",
	"pages/admin/plugins/catalog/plugin-catalog-page.tsx",
	"pages/admin/plugins/by-id/plugins-by-id-page.tsx",
	"pages/admin/updates/updates-page.tsx",
	"pages/admin/updates/components/update-stream-block-dialog.tsx",
	"pages/admin/downloads/downloads-page.tsx",
	"pages/admin/metadata/metadata-page.tsx",
	"pages/admin/metadata/_components/metadata-header-actions.tsx",
	"pages/admin/media/media-page.tsx",
	"pages/admin/media/components/media-search-sort-bar.tsx",
];

const ROLE_DECISION = /\b(?:role\s*===?\s*["']admin["']|isAdminUser\s*\()/;

describe("server-owned admin decisions", () => {
	test("no migrated admin file derives a decision from the user's role", () => {
		const offenders = MIGRATED_FILES.filter((file) => ROLE_DECISION.test(read(file)));

		expect(offenders).toEqual([]);
	});

	test("each migrated DTO consumer reads its actions from the server", () => {
		expect(read("pages/admin/users/components/user-item-parts.tsx")).toContain("user.actions?.manage");
		expect(read("pages/admin/plugins/components/plugin-card.tsx")).toContain("plugin.actions?.manage");
		expect(read("pages/admin/updates/updates-page.tsx")).toContain("status.actions?.install");
		expect(read("pages/admin/downloads/downloads-page.tsx")).toContain("job.actions?.delete");
	});

	test("metadata and media bulk visibility comes from viewer permissions", () => {
		expect(read("pages/admin/metadata/metadata-page.tsx")).toContain('hasPermission("metadata.edit")');
		expect(read("pages/admin/metadata/metadata-page.tsx")).toContain('hasPermission("metadata.delete")');
		expect(read("pages/admin/media/media-page.tsx")).toContain('hasPermission("media.manage")');
	});
});
