import { describe, expect, test } from "bun:test";

import type { MaintenanceStatus } from "@reelvault/sdk/common";

import {
	clearMaintenanceProgress,
	formatPlanValue,
	getMaintenanceProgressSnapshot,
	isActiveMaintenance,
	isConfirmationReady,
	maintenanceInvalidationKeys,
	publishMaintenanceProgress,
	settingsPlanRows,
	settingsPlanSummary,
	updatePlanFacts,
} from "@/client/hooks/use-admin-maintenance";
import { adminKeys, adminSettingsKeys } from "@/client/utils/query-keys";

const settingsPlan = {
	kind: "import",
	items: [
		{
			key: "streaming.transcoding.maxWorkers",
			group: "streaming",
			before: 2,
			after: 8,
			status: "changed",
			restartRequired: true,
			sideEffects: ["ffmpeg.reinit"],
		},
		{
			key: "system.api.secret",
			group: "system",
			before: "***",
			after: "***",
			status: "secret-redacted",
			reason: "admin.settings.secret_redacted",
		},
		{
			key: "scanning.unknown",
			group: "scanning",
			before: 7,
			after: "oops",
			status: "invalid",
			reason: "admin.settings.invalid_value",
		},
		{
			key: "resources.monitoringEnabled",
			group: "resources",
			before: true,
			after: true,
			status: "unchanged",
		},
	],
	changed: 1,
	invalid: 1,
	restartRequired: true,
};

describe("settings preview rows", () => {
	test("renders server facts without re-validating them", () => {
		expect(settingsPlanRows(settingsPlan)).toEqual([
			{
				key: "streaming.transcoding.maxWorkers",
				group: "streaming",
				before: "2",
				after: "8",
				status: "changed",
				restartRequired: true,
				notice: "ffmpeg.reinit",
			},
			{
				key: "system.api.secret",
				group: "system",
				before: "***",
				after: "***",
				status: "secret-redacted",
				restartRequired: false,
				notice: "admin.settings.secret_redacted",
			},
			{
				key: "scanning.unknown",
				group: "scanning",
				before: "7",
				after: "oops",
				status: "invalid",
				restartRequired: false,
				notice: "admin.settings.invalid_value",
			},
			{
				key: "resources.monitoringEnabled",
				group: "resources",
				before: "true",
				after: "true",
				status: "unchanged",
				restartRequired: false,
			},
		]);
	});

	test("keeps invalid and redacted rows visible in the summary", () => {
		expect(settingsPlanSummary(settingsPlan)).toEqual({ changed: 1, invalid: 1, restartRequired: true });
	});

	test("an unrecognised plan yields no rows and no changes", () => {
		expect(settingsPlanRows({ settings: { a: 1 } })).toEqual([]);
		expect(settingsPlanSummary({ settings: { a: 1 } })).toEqual({ changed: 0, invalid: 0, restartRequired: false });
	});

	test("absent values are rendered as a dash and objects as JSON", () => {
		expect(formatPlanValue(undefined)).toBe("—");
		expect(formatPlanValue(null)).toBe("null");
		expect(formatPlanValue({ quality: 80 })).toBe('{"quality":80}');
	});
});

describe("explicit confirmation gate", () => {
	test("needs both a token and the exact typed phrase", () => {
		expect(isConfirmationReady("rv1.settings-import.1", "CONFIRM", "CONFIRM")).toBe(true);
		expect(isConfirmationReady(undefined, "CONFIRM", "CONFIRM")).toBe(false);
		expect(isConfirmationReady("rv1.settings-import.1", "confirm", "CONFIRM")).toBe(false);
		expect(isConfirmationReady("rv1.settings-import.1", "", "")).toBe(false);
	});
});

describe("update preview facts", () => {
	const EMPTY_FACTS = {
		version: null,
		fromVersion: null,
		checksum: null,
		activeStreams: null,
		backupFileName: null,
		previousApiContractVersion: null,
		previousSchemaVersion: null,
		incompatiblePlugins: [],
	};

	test("reads only facts the server published", () => {
		expect(
			updatePlanFacts({
				target: "server",
				targetVersion: "1.4.1",
				fromVersion: "1.4.0",
				checksum: "abc123",
				activeStreams: 2,
			}),
		).toEqual({ ...EMPTY_FACTS, version: "1.4.1", fromVersion: "1.4.0", checksum: "abc123", activeStreams: 2 });
	});

	test("reads rollback backup, contract, schema and incompatible plugins", () => {
		expect(
			updatePlanFacts({
				target: "server",
				targetVersion: "1.3.0",
				fromVersion: "1.4.0",
				activeStreams: 0,
				backupFileName: "reelvault_pre_update.sqlite",
				previousApiContractVersion: "1.3.0",
				previousSchemaVersion: "20260101000000_1.3.0_release",
				incompatiblePlugins: [
					{ id: "org.example.a", minServerVersion: "1.5.0" },
					{ id: "org.example.b", minServerVersion: "1.4.0" },
					{ id: "malformed" },
				],
			}),
		).toMatchObject({
			version: "1.3.0",
			fromVersion: "1.4.0",
			backupFileName: "reelvault_pre_update.sqlite",
			previousApiContractVersion: "1.3.0",
			previousSchemaVersion: "20260101000000_1.3.0_release",
			incompatiblePlugins: [
				{ id: "org.example.a", minServerVersion: "1.5.0" },
				{ id: "org.example.b", minServerVersion: "1.4.0" },
			],
		});
	});

	test("a missing plan reports no facts", () => {
		expect(updatePlanFacts(undefined)).toEqual(EMPTY_FACTS);
	});
});

describe("maintenance invalidation", () => {
	test("settings actions refresh settings and capabilities", () => {
		expect(maintenanceInvalidationKeys("settings-import")).toEqual([adminSettingsKeys.all, adminKeys.ffmpegCapabilities()]);
		expect(maintenanceInvalidationKeys("settings-reset")).toEqual([adminSettingsKeys.all, adminKeys.ffmpegCapabilities()]);
	});

	test("restore refreshes backups, migrations and settings", () => {
		expect(maintenanceInvalidationKeys("database-restore")).toEqual([
			adminKeys.backups(),
			adminKeys.databaseMigrations(),
			adminSettingsKeys.all,
		]);
	});

	test("update actions refresh status and history", () => {
		expect(maintenanceInvalidationKeys("update-install")).toEqual([adminKeys.updateStatus(), adminKeys.updateHistoryAll()]);
		expect(maintenanceInvalidationKeys("update-install-all")).toEqual([adminKeys.updateStatus(), adminKeys.updateHistoryAll()]);
		expect(maintenanceInvalidationKeys("update-rollback")).toEqual([adminKeys.updateStatus(), adminKeys.updateHistoryAll()]);
	});
});

describe("maintenance progress store", () => {
	test("publishes a status and clears it on request", () => {
		const status: MaintenanceStatus = {
			operationId: "operation-1",
			action: "update-install",
			stage: "downloading",
			percent: 20,
			at: "2026-12-01T10:00:00.000Z",
			completed: false,
			failed: false,
		};
		clearMaintenanceProgress();
		publishMaintenanceProgress(status);
		expect(getMaintenanceProgressSnapshot()).toEqual(status);
		expect(isActiveMaintenance(getMaintenanceProgressSnapshot())).toBe(true);
		clearMaintenanceProgress();
		expect(getMaintenanceProgressSnapshot()).toBeNull();
	});

	test("a terminal status is no longer active", () => {
		publishMaintenanceProgress({
			operationId: "operation-2",
			action: "settings-import",
			stage: "done",
			at: "2026-12-01T10:01:00.000Z",
			completed: true,
			failed: false,
		});
		expect(isActiveMaintenance(getMaintenanceProgressSnapshot())).toBe(false);
		clearMaintenanceProgress();
	});
});
