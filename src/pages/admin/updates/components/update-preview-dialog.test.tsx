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

function preview(): MaintenancePreviewResponse {
	return {
		plan: { activeStreams: 0, version: "1.3.0", fromVersion: "1.4.0" },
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
});
