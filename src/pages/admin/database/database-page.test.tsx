import { afterEach, describe, expect, mock, test } from "bun:test";

import type { SystemSettingsGrouped } from "@reelvault/sdk";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Database page: one-time restore result notice and the upload toggle right in the restore UI. */

ensureDom();
overwriteGetLocale(() => "en");

const acknowledgeRestoreResult = mock(() => Promise.resolve({ success: true }));
const updateSettings = mock((_updates: Record<string, unknown>) => Promise.resolve({}));

const restoreNotice = {
	fileName: "nightly.sqlite",
	outcome: "completed" as const,
	reverted: false,
	fingerprintMismatch: false,
	operationId: "op-1",
	preRestoreBackup: "pre-restore.sqlite",
	completedAt: "2026-01-01T12:00:00.000Z",
	durationMs: 1500,
	acknowledged: false,
};

const settings: SystemSettingsGrouped = {
	resources: [],
	workers: [],
	streaming: [],
	scanning: [],
	images: [],
	markers: [],
	trickplay: [],
	playback_defaults: [],
	downloads: [],
	network: [],
	system: [
		{
			key: "system.database.backupUploadEnabled",
			group: "system",
			type: "boolean",
			value: false,
			default: false,
			isCustom: false,
		},
		{
			key: "system.database.backupUploadMaxBytes",
			group: "system",
			type: "number",
			value: 2 * 1024 ** 3,
			default: 2 * 1024 ** 3,
			min: 1024 ** 2,
			max: 16 * 1024 ** 3,
			unit: "bytes",
			isCustom: false,
		},
	],
};

const mutation = { isPending: false, data: undefined, isError: false, error: null, mutateAsync: mock(() => Promise.resolve()) };

await mock.module("@/client/hooks/use-admin-backups", () => ({
	useAdminBackups: () => ({
		backupsQuery: { isLoading: false, isError: false, data: [], isFetching: false, refetch: () => Promise.resolve() },
		backups: [],
		createBackupMutation: mutation,
		deleteBackupMutation: mutation,
		uploadBackupMutation: mutation,
		cancelBackupUpload: () => undefined,
		restoreMutation: mutation,
		restorePreviewMutation: mutation,
		restoreBlock: null,
		confirmRestoreBlock: () => undefined,
		dismissRestoreBlock: () => undefined,
		integrityMutation: mutation,
		optimizeMutation: mutation,
	}),
}));

await mock.module("@/client/hooks/use-admin-settings", () => ({
	useAdminSettings: () => ({
		settings,
		isLoading: false,
		isFetching: false,
		error: null,
		refetch: () => Promise.resolve(),
		updateSettings,
		isUpdating: false,
	}),
}));

await mock.module("@/client/hooks/use-admin-restore-result", () => ({
	useAdminRestoreResult: () => ({
		notice: restoreNotice,
		isLoading: false,
		acknowledge: acknowledgeRestoreResult,
		isAcknowledging: false,
	}),
}));

await mock.module("@/pages/admin/database/components/backup-targets-section", () => ({ BackupTargetsSection: () => null }));
await mock.module("@/pages/admin/database/components/database-migrations-section", () => ({ DatabaseMigrationsSection: () => null }));

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { default: AdminDatabasePage } = await import("@/pages/admin/database/database-page");

afterEach(() => {
	cleanup();
	acknowledgeRestoreResult.mockClear();
	updateSettings.mockClear();
});
registerDomSuite(() => mock.restore());

describe("admin database page restore UI", () => {
	test("shows the persisted restore result once and acknowledges it", async () => {
		const view = render(<AdminDatabasePage />);

		await waitFor(() => expect(view.getByText(m.admin_database_restore_result_completed_title())).toBeTruthy());
		expect(view.getByText(m.admin_database_restore_result_pre_backup({ fileName: "pre-restore.sqlite" }))).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: m.admin_database_restore_result_dismiss() }));
		expect(acknowledgeRestoreResult).toHaveBeenCalledTimes(1);
	});

	test("toggles backup upload from the restore page and shows the cap context", () => {
		const view = render(<AdminDatabasePage />);
		const toggle = view.getByRole("switch", { name: m.admin_settings_backup_upload_enabled() });

		expect(view.getByText(m.admin_database_upload_disabled_hint())).toBeTruthy();
		expect(view.getByText(m.admin_database_upload_limit_hint({ limit: "2 GB" }))).toBeTruthy();

		fireEvent.click(toggle);
		expect(updateSettings).toHaveBeenCalledWith({ "system.database.backupUploadEnabled": true });
		expect(view.getByRole("button", { name: m.admin_database_create_backup() })).toBeTruthy();
	});
});
