import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { AdminDownloadJob, AdminUpdateStatus, AdminUser } from "@reelvault/sdk";
import type { ReactNode } from "react";
import type AdminDownloadsPageType from "@/pages/admin/downloads/downloads-page";
import type { PluginCatalogDetail } from "@/pages/admin/plugins/components/plugin-catalog-detail";
import type AdminUpdatesPageType from "@/pages/admin/updates/updates-page";
import type { UserActions } from "@/pages/admin/users/components/user-item-parts";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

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
let downloadJobsFixture: AdminDownloadJob[] = [];

let UserActionsComponent: typeof UserActions;
let PluginCatalogDetailComponent: typeof PluginCatalogDetail;
let AdminUpdatesPageComponent: typeof AdminUpdatesPageType;
let AdminDownloadsPageComponent: typeof AdminDownloadsPageType;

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
			data: { data: [], totalPages: 0 },
			isLoading: false,
			isFetching: false,
			error: null,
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

	const downloadHooks = await import("@/client/hooks/use-downloads");
	await mock.module("@/client/hooks/use-downloads", () => ({
		...downloadHooks,
		useAdminDownloadJobs: () => ({
			data: {
				data: downloadJobsFixture,
				counts: { pending: 0, processing: 0, completed: 0, failed: downloadJobsFixture.length, cancelled: 0 },
				totalPages: 1,
			},
			isLoading: false,
			isFetching: false,
			isError: false,
			error: null,
			refetch: noop,
		}),
		useAdminDeleteDownloadJob: () => ({ mutateAsync: noop }),
	}));

	({ UserActions: UserActionsComponent } = await import("@/pages/admin/users/components/user-item-parts"));
	({ PluginCatalogDetail: PluginCatalogDetailComponent } = await import("@/pages/admin/plugins/components/plugin-catalog-detail"));
	({ default: AdminUpdatesPageComponent } = await import("@/pages/admin/updates/updates-page"));
	({ default: AdminDownloadsPageComponent } = await import("@/pages/admin/downloads/downloads-page"));
});

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

function adminUser(actions: AdminUser["actions"]): AdminUser {
	return {
		id: "user-1",
		name: "Ada",
		email: "ada@example.com",
		role: "user",
		banned: false,
		banReason: null,
		banExpires: null,
		twoFactorEnabled: false,
		lastActiveAt: null,
		activeSessionCount: 0,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
		actions,
	};
}

describe("admin user actions", () => {
	test("an allowed manage and delete decision leaves the controls enabled", async () => {
		const user = adminUser({ manage: { allowed: true }, delete: { allowed: true } });
		const view = render(<UserActionsComponent user={user} isUpdating={false} onToggleBan={noop} onToggleRole={noop} onDelete={noop} />);

		expect((view.getByRole("button", { name: "Grant admin privileges" }) as HTMLButtonElement).disabled).toBe(false);
		expect(((await view.findByRole("button", { name: "Delete account Ada" })) as HTMLButtonElement).disabled).toBe(false);
		expect(view.queryByText("You cannot change your own account.")).toBeNull();
	});

	test("self and last-admin reasons disable the controls and stay visible", () => {
		const user = adminUser({
			manage: { allowed: false, reason: "user.self" },
			delete: { allowed: false, reason: "user.last_admin" },
		});
		const view = render(<UserActionsComponent user={user} isUpdating={false} onToggleBan={noop} onToggleRole={noop} onDelete={noop} />);

		expect((view.getByRole("button", { name: "Grant admin privileges" }) as HTMLButtonElement).disabled).toBe(true);
		expect((view.getByRole("button", { name: "Delete account Ada" }) as HTMLButtonElement).disabled).toBe(true);
		expect(view.getByText("You cannot change your own account.")).toBeTruthy();
		expect(view.getByText("This is the last administrator account.")).toBeTruthy();
	});
});

function catalogEntry(status: "available" | "installed" | "update-available") {
	return {
		id: "org.reelvault.example",
		name: "Example",
		version: "2.0.0",
		category: "metadata" as const,
		status,
		repositoryId: "repo-1",
		repositoryName: "Official",
		installedVersion: null,
	};
}

describe("plugin catalog actions", () => {
	test("an allowed install keeps the install button enabled", () => {
		const view = render(
			<PluginCatalogDetailComponent
				entry={catalogEntry("available")}
				isBusy={false}
				install={{ allowed: true }}
				uninstall={{ allowed: true }}
				onInstall={noopVoid}
				onUninstall={noopVoid}
			/>,
		);

		expect((view.getByRole("button", { name: "Install" }) as HTMLButtonElement).disabled).toBe(false);
		expect(view.queryByText("This plugin is pinned to its installed version.")).toBeNull();
	});

	test("pinned and incompatible reasons disable the matching controls and stay visible", () => {
		const view = render(
			<PluginCatalogDetailComponent
				entry={catalogEntry("update-available")}
				isBusy={false}
				install={{ allowed: false, reason: "plugin.pinned" }}
				uninstall={{ allowed: false, reason: "plugin.incompatible" }}
				onInstall={noopVoid}
				onUninstall={noopVoid}
			/>,
		);

		const update = view.getByRole("button", { name: "Update" }) as HTMLButtonElement;
		expect(update.disabled).toBe(true);
		expect(view.getAllByText("This plugin is pinned to its installed version.").length).toBeGreaterThan(0);
		expect(view.getByText("This plugin cannot be changed in its current state.")).toBeTruthy();
	});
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
		actions,
	};
}

describe("update actions", () => {
	test("active streams, missing updates and an unavailable cancel explain the disabled controls", () => {
		updateStatusFixture = updateStatus({
			install: { allowed: false, reason: "update.active_streams" },
			rollback: { allowed: false, reason: "update.no_update" },
			cancel: { allowed: false, reason: "update.cancel_unavailable" },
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
});

function downloadJob(actions: NonNullable<AdminDownloadJob["actions"]>, status: AdminDownloadJob["status"]): AdminDownloadJob {
	return {
		id: "job-1",
		mediaFileId: "file-1",
		metadataId: "meta-1",
		profileId: "profile-1",
		quality: "original",
		status,
		progressPercent: 0,
		sizeBytes: null,
		fileName: "movie.mkv",
		downloadUrl: null,
		errorCode: null,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-01T00:00:00.000Z",
		actions,
	};
}

describe("admin download actions", () => {
	test("delete follows the server decision and a retry reason stays visible", () => {
		downloadJobsFixture = [
			downloadJob(
				{
					delete: { allowed: false, reason: "permission.denied" },
					refresh: { allowed: false, reason: "download.not_retryable" },
				},
				"failed",
			),
		];
		const view = render(<AdminDownloadsPageComponent />);

		expect((view.getByRole("button", { name: "Delete file" }) as HTMLButtonElement).disabled).toBe(true);
		expect(view.getByText("You do not have permission to perform this action.")).toBeTruthy();
		expect(view.getByText("This download cannot be retried. Start a new download instead.")).toBeTruthy();
	});
});
