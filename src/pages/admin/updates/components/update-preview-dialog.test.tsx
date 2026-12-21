import { afterEach, describe, expect, test } from "bun:test";

import type { AdminUpdateStatus, MaintenancePreviewResponse } from "@reelvault/sdk";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render, waitFor, within } = await import("@testing-library/react");
const { UpdatePreviewDialog } = await import("@/pages/admin/updates/components/update-preview-dialog");

afterEach(cleanup);
registerDomSuite();

const status: AdminUpdateStatus = {
	serverVersion: "1.4.0",
	webVersion: "1.4.0",
	serverUpdateAvailable: false,
	webUpdateAvailable: false,
	webRequiresServerUpdate: false,
	serverLatest: null,
	webLatest: null,
	installType: "archive",
	flavor: "default",
	environment: { container: null, rootless: false, systemd: null },
	serverRollbackAvailable: true,
	webRollbackAvailable: true,
	lastCheckedAt: null,
	serverLastErrorCode: null,
	webLastErrorCode: null,
	job: null,
	contractCompatibility: "matching",
};

// The locked @reelvault/sdk@1.6.1 types MaintenancePreviewResponse.plan as any;
// type the update-action fixture locally until the SDK contract is published.
interface UpdatePlanFixture {
	action: "update-install" | "update-rollback";
	target: "server" | "web";
	installType: "archive" | "docker" | "dev";
	fromVersion: string | null;
	targetVersion: string;
	assetName: string | null;
	assetSize: number | null;
	checksum: string | null;
	force: boolean;
	activeStreams: number;
	backupFileName?: string | null;
	previousApiContractVersion?: string | null;
	previousSchemaVersion?: string | null;
	incompatiblePlugins?: Array<{ id: string; minServerVersion: string }>;
}

function preview(overrides: Partial<UpdatePlanFixture> = {}): MaintenancePreviewResponse {
	const plan: UpdatePlanFixture = {
		action: "update-rollback",
		target: "server",
		installType: "archive",
		fromVersion: "1.4.0",
		targetVersion: "1.3.0",
		assetName: null,
		assetSize: null,
		checksum: null,
		force: false,
		activeStreams: 0,
		...overrides,
	};

	return {
		plan,
		confirmToken: "tok-1",
		expiresAt: "2026-12-19T12:00:00.000Z",
		operationId: "op-1",
	};
}

describe("update preview rollback warnings", () => {
	test("a server rollback warns that the database is not rolled back and points at a manual restore", async () => {
		const view = render(
			<UpdatePreviewDialog
				pending={{ action: "rollback", target: "server", force: false, preview: preview() }}
				status={status}
				onOpenChange={() => undefined}
				onApply={() => Promise.resolve()}
			/>,
		);

		await waitFor(() => expect(within(view.baseElement).getByRole("dialog")).toBeTruthy());
		const dialog = within(view.baseElement).getByRole("dialog");
		expect(within(dialog).getByText(m.admin_updates_rollback_confirm_description())).toBeTruthy();
		expect(within(dialog).getByText(m.admin_updates_rollback_database_warning())).toBeTruthy();
	});

	test("a web rollback does not show the database warning", async () => {
		const view = render(
			<UpdatePreviewDialog
				pending={{ action: "rollback", target: "web", force: false, preview: preview() }}
				status={status}
				onOpenChange={() => undefined}
				onApply={() => Promise.resolve()}
			/>,
		);

		await waitFor(() => expect(within(view.baseElement).getByRole("dialog")).toBeTruthy());
		expect(within(within(view.baseElement).getByRole("dialog")).queryByText(m.admin_updates_rollback_database_warning())).toBeNull();
	});

	test("a server rollback shows the backup, API contract, schema and incompatible plugins from the plan", async () => {
		const view = render(
			<UpdatePreviewDialog
				pending={{
					action: "rollback",
					target: "server",
					force: false,
					preview: preview({
						backupFileName: "reelvault_pre_update_140.sqlite",
						previousApiContractVersion: "1.3.0",
						previousSchemaVersion: "20260101000000_1.3.0_release",
						incompatiblePlugins: [{ id: "org.example.needs-new-host", minServerVersion: "1.5.0" }],
					}),
				}}
				status={status}
				onOpenChange={() => undefined}
				onApply={() => Promise.resolve()}
			/>,
		);

		await waitFor(() => expect(within(view.baseElement).getByRole("dialog")).toBeTruthy());
		const dialog = within(view.baseElement).getByRole("dialog");
		expect(within(dialog).getByText(m.admin_updates_preview_backup_file())).toBeTruthy();
		expect(within(dialog).getByText("reelvault_pre_update_140.sqlite")).toBeTruthy();
		expect(within(dialog).getByText(m.admin_updates_preview_api_contract())).toBeTruthy();
		// Target version and previous API contract both read 1.3.0.
		expect(within(dialog).getAllByText("1.3.0")).toHaveLength(2);
		expect(within(dialog).getByText(m.admin_updates_preview_schema_version())).toBeTruthy();
		expect(within(dialog).getByText("20260101000000_1.3.0_release")).toBeTruthy();
		expect(within(dialog).getByText(m.admin_updates_preview_incompatible_plugins())).toBeTruthy();
		expect(
			within(dialog).getByText(
				m.admin_updates_preview_incompatible_plugin_item({ plugin: "org.example.needs-new-host", version: "1.5.0" }),
			),
		).toBeTruthy();
	});

	test("an install preview ignores rollback-only fields even when present", async () => {
		const view = render(
			<UpdatePreviewDialog
				pending={{
					action: "install",
					target: "server",
					force: false,
					preview: preview({
						action: "update-install",
						targetVersion: "1.5.0",
						backupFileName: "should-not-render.sqlite",
						incompatiblePlugins: [{ id: "org.example.needs-new-host", minServerVersion: "1.5.0" }],
					}),
				}}
				status={status}
				onOpenChange={() => undefined}
				onApply={() => Promise.resolve()}
			/>,
		);

		await waitFor(() => expect(within(view.baseElement).getByRole("dialog")).toBeTruthy());
		const dialog = within(view.baseElement).getByRole("dialog");
		expect(within(dialog).queryByText(m.admin_updates_preview_backup_file())).toBeNull();
		expect(within(dialog).queryByText("should-not-render.sqlite")).toBeNull();
		expect(within(dialog).queryByText(m.admin_updates_preview_incompatible_plugins())).toBeNull();
	});
});
