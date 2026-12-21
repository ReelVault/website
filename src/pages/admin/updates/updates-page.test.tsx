import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { AdminUpdateStatus } from "@reelvault/sdk";
import type { ReactNode } from "react";

import type AdminUpdatesPageType from "@/pages/admin/updates/updates-page";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Admin controls follow the action decisions on the server DTO. A viewer's role
 * never decides what a button does: `allowed` disables it and `reason` explains
 * why. These tests render the real controls with allowed and refused decisions.
 * Mocks are installed in `beforeAll` so other UI test files' module stubs cannot
 * leak into the components under test.
 */

ensureDom();

const { cleanup, render } = await import("@testing-library/react");

overwriteGetLocale(() => "en");

const noop = () => Promise.resolve();
const noopVoid = () => undefined;

function TestLink({ children, className }: { children: ReactNode; className?: string }) {
	return <span className={className}>{children}</span>;
}

let updateStatusFixture: AdminUpdateStatus;
let AdminUpdatesPageComponent: typeof AdminUpdatesPageType;

const VERSION_161_TEXT = /1\.6\.1/;
const BACKUP_NULL_TEXT = /Pre-update backup: null/;

let historyError: Error | null = null;
let historyData: { data: unknown[]; totalPages: number } | undefined = { data: [], totalPages: 0 };

beforeAll(async () => {
	const router = await import("@tanstack/react-router");
	await mock.module("@tanstack/react-router", () => ({
		...router,
		Link: TestLink,
		useNavigate: () => () => Promise.resolve(),
		useSearch: () => ({}),
	}));

	const updateHooks = await import("@/client/hooks/use-admin-update");
	await mock.module("@/client/hooks/use-admin-update", () => ({
		...updateHooks,
		useAdminUpdate: () => ({
			status: updateStatusFixture,
			statusQuery: { refetch: noop, isRefetching: false },
			checkNow: noop,
			isChecking: false,
			install: noop,
			isInstalling: false,
			rollback: noop,
			isRollingBack: false,
			cancel: noop,
			isCancelling: false,
			streamBlock: null,
			confirmStreamBlock: noopVoid,
			dismissStreamBlock: noopVoid,
		}),
		useAdminUpdateHistory: () => ({
			data: historyData,
			isLoading: false,
			isFetching: false,
			error: historyError,
			refetch: noop,
		}),
	}));

	await mock.module("@/client/hooks/use-admin-install-all", () => ({
		useAdminInstallAll: () => ({
			pending: null,
			isPreviewing: false,
			isInstalling: false,
			streamBlock: null,
			preview: noopVoid,
			install: noop,
			dismissPending: noopVoid,
			confirmStreamBlock: noopVoid,
			dismissStreamBlock: noopVoid,
		}),
	}));

	({ default: AdminUpdatesPageComponent } = await import("@/pages/admin/updates/updates-page"));
});

afterEach(() => {
	cleanup();
	historyError = null;
	historyData = { data: [], totalPages: 0 };
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

function updateStatus(actions: NonNullable<AdminUpdateStatus["actions"]>, job: AdminUpdateStatus["job"] = null): AdminUpdateStatus {
	return {
		serverVersion: "1.3.9",
		webVersion: "1.3.9",
		serverLatest: null,
		webLatest: null,
		serverUpdateAvailable: false,
		webUpdateAvailable: false,
		serverRollbackAvailable: false,
		webRollbackAvailable: false,
		installType: "archive",
		flavor: "default",
		environment: { container: null, rootless: false, systemd: null },
		job,
		serverLastErrorCode: null,
		webLastErrorCode: null,
		lastCheckedAt: null,
		webRequiresServerUpdate: false,
		contractCompatibility: "matching",
		actions,
	};
}

describe("update actions", () => {
	test("active streams, missing updates and an unavailable cancel explain the disabled controls", () => {
		updateStatusFixture = updateStatus({
			install: { allowed: false, code: "update.active_streams" },
			rollback: { allowed: false, code: "update.no_update" },
			cancel: { allowed: false, code: "update.cancel_unavailable" },
		});
		const view = render(<AdminUpdatesPageComponent />);

		expect(view.getAllByText("Wait for active streams to finish before changing the version.").length).toBeGreaterThan(0);
		expect(view.getAllByText("No update or rollback is available for this installation.").length).toBeGreaterThan(0);
		expect(view.getAllByText("No update is running that can be cancelled.").length).toBeGreaterThan(0);
	});

	test("an allowed install and cancel are enabled without a local state check", () => {
		updateStatusFixture = updateStatus(
			{
				install: { allowed: true },
				rollback: { allowed: true },
				cancel: { allowed: true },
			},
			{ target: "server", state: "downloading", progressPercent: 10, message: null, startedAt: "2026-01-01T00:00:00.000Z" },
		);
		const view = render(<AdminUpdatesPageComponent />);

		const install = view.getAllByRole("button", { name: "Release information unavailable" })[0] as HTMLButtonElement;
		expect(install.disabled).toBe(false);
		expect((view.getByRole("button", { name: "Cancel update" }) as HTMLButtonElement).disabled).toBe(false);
		expect(view.queryByText("No update is running that can be cancelled.")).toBeNull();
	});

	// While the server restarts mid-install the history poll fails by design:
	// the section must keep the last entries instead of flipping to the error.
	test("a failed history poll with cached entries keeps the entries", () => {
		historyError = new Error("poll failed");
		historyData = {
			data: [
				{
					id: "hist-1",
					action: "install",
					target: "server",
					status: "succeeded",
					fromVersion: "1.6.0",
					toVersion: "1.6.1",
					startedAt: "2026-01-01T00:00:00.000Z",
					errorMessage: null,
				},
			],
			totalPages: 1,
		};
		const view = render(<AdminUpdatesPageComponent />);

		expect(view.getByText(VERSION_161_TEXT)).toBeTruthy();
		expect(view.queryByText("Could not load data")).toBeNull();
	});

	test("a failed history read without cached data shows the error state", () => {
		historyError = new Error("load failed");
		historyData = undefined;
		const view = render(<AdminUpdatesPageComponent />);

		expect(view.getByText("Could not load data")).toBeTruthy();
	});

	test("history translates known error codes, falls back for unknown codes and keeps plain sentences", () => {
		updateStatusFixture = updateStatus({ install: { allowed: true }, rollback: { allowed: true }, cancel: { allowed: true } });
		historyData = {
			data: [
				{
					id: "hist-code",
					action: "install",
					target: "server",
					status: "failed",
					fromVersion: "1.6.0",
					toVersion: "1.6.1",
					startedAt: "2026-01-01T00:00:00.000Z",
					errorMessage: "update.install_already_running",
				},
				{
					id: "hist-unknown",
					action: "install",
					target: "web",
					status: "failed",
					fromVersion: "1.6.0",
					toVersion: "1.6.1",
					startedAt: "2026-01-01T00:00:00.000Z",
					errorMessage: "update.future_reason",
				},
				{
					id: "hist-sentence",
					action: "install",
					target: "server",
					status: "failed",
					fromVersion: "1.6.0",
					toVersion: "1.6.1",
					startedAt: "2026-01-01T00:00:00.000Z",
					errorMessage: "Interrupted before it finished",
				},
			],
			totalPages: 1,
		};
		const view = render(<AdminUpdatesPageComponent />);

		expect(view.getByText("An update is already in progress.")).toBeTruthy();
		expect(view.queryByText("update.install_already_running")).toBeNull();
		expect(view.getAllByText("The update failed.")).toHaveLength(1);
		expect(view.queryByText("update.future_reason")).toBeNull();
		expect(view.getByText("Interrupted before it finished")).toBeTruthy();
	});

	test("history shows the linked pre-update backup file when the server sends one", () => {
		historyData = {
			data: [
				{
					id: "hist-rollback",
					action: "rollback",
					target: "server",
					status: "succeeded",
					fromVersion: "1.6.1",
					toVersion: "1.6.0",
					startedAt: "2026-01-01T00:00:00.000Z",
					errorMessage: null,
					backupFileName: "reelvault_pre_update_161.sqlite",
				},
				{
					id: "hist-install",
					action: "install",
					target: "server",
					status: "succeeded",
					fromVersion: "1.5.0",
					toVersion: "1.6.0",
					startedAt: "2026-01-01T00:00:00.000Z",
					errorMessage: null,
					backupFileName: null,
				},
			],
			totalPages: 1,
		};
		const view = render(<AdminUpdatesPageComponent />);

		expect(view.getByText("Pre-update backup: reelvault_pre_update_161.sqlite")).toBeTruthy();
		expect(view.queryByText(BACKUP_NULL_TEXT)).toBeNull();
	});
});
