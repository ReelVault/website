import { afterAll, afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import type { AdminUpdateInstallResponse, HealthStatus, MaintenancePreviewResponse } from "@reelvault/sdk";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * The page and the server speak one API contract. A page newer than the server keeps working. A server newer than the
 * page reloads once for a newer bundle, then blocks behind one action that installs the web UI.
 */

ensureDom();

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { ReelVaultError } = await import("@reelvault/sdk/client");
const { reelvault } = await import("@/client/client");
const { API_CONTRACT_VERSION } = await import("@/components/providers/api-contract.utils");
const { ApiContractProvider } = await import("@/components/providers/api-contract-provider");

overwriteGetLocale(() => "en");

const UPDATE_INSTALL_URL = "/v1/admin/update/install";
const NEWER_CONTRACT = "2.0.0";
const CONTRACT_LINE_PATTERN = /^\d+\.\d+\.0$/;

const WEB_PREVIEW: MaintenancePreviewResponse = {
	plan: {},
	confirmToken: "web-token",
	expiresAt: "2026-01-01T00:02:00.000Z",
	operationId: "op-web",
};

const WEB_INSTALL: AdminUpdateInstallResponse = { started: true, target: "web", version: "1.5.0" };

function healthWith(apiContractVersion: string): HealthStatus {
	return {
		status: "ok",
		timestamp: "2026-01-01T00:00:00.000Z",
		uptime: 1,
		environment: "test",
		subsystems: [],
		apiContractVersion,
	};
}

/** The guard the provider sets before it reloads once for a server it cannot yet run against. */
function reloadGuard(serverContract: string): string {
	return `reelvault:api-contract-reload:development:${serverContract}`;
}

function renderProvider() {
	return render(
		<ApiContractProvider>
			<div data-testid="app">app shell</div>
		</ApiContractProvider>,
	);
}

beforeEach(() => {
	sessionStorage.clear();
});

afterEach(() => {
	cleanup();
	mock.restore();
});

afterAll(() => {
	unregisterDom();
});

describe("API contract check", () => {
	test("the page speaks the contract of its minor release line", () => {
		expect(API_CONTRACT_VERSION).toMatch(CONTRACT_LINE_PATTERN);
	});

	test("a server on the same contract is accepted without a reload or a block", async () => {
		spyOn(reelvault.health, "check").mockResolvedValue(healthWith(API_CONTRACT_VERSION));

		const view = renderProvider();
		await waitFor(() => expect(view.getByTestId("app").textContent).toBe("app shell"));

		expect(sessionStorage.length).toBe(0);
	});

	test("a page newer than the server is accepted without a reload or a block", async () => {
		spyOn(reelvault.health, "check").mockResolvedValue(healthWith("1.3.0"));

		const view = renderProvider();
		await waitFor(() => expect(view.getByTestId("app").textContent).toBe("app shell"));

		expect(sessionStorage.length).toBe(0);
	});

	test("a server on a newer contract reloads once before it blocks", async () => {
		spyOn(reelvault.health, "check").mockResolvedValue(healthWith(NEWER_CONTRACT));

		const view = renderProvider();

		await waitFor(() => expect(sessionStorage.getItem(reloadGuard(NEWER_CONTRACT))).toBe("1"));
		expect(view.getByTestId("app").textContent).toBe("app shell");
	});

	test("a newer server, once the reload has been tried, blocks behind one update action", async () => {
		sessionStorage.setItem(reloadGuard(NEWER_CONTRACT), "1");
		spyOn(reelvault.health, "check").mockResolvedValue(healthWith(NEWER_CONTRACT));

		const view = renderProvider();

		await view.findByText(
			`This web UI (API ${API_CONTRACT_VERSION}) is older than the server (API ${NEWER_CONTRACT}). Update the web UI to continue.`,
		);
		expect(view.queryByTestId("app")).toBeNull();
		expect(view.getByRole("button", { name: "Update web UI" })).toBeDefined();
		expect(view.getByRole("button", { name: "Try again" })).toBeDefined();
	});

	test("a contract that cannot be ordered against the page blocks after the reload", async () => {
		sessionStorage.setItem(reloadGuard("custom-build"), "1");
		spyOn(reelvault.health, "check").mockResolvedValue(healthWith("custom-build"));

		const view = renderProvider();

		await view.findByRole("button", { name: "Update web UI" });
		expect(view.queryByTestId("app")).toBeNull();
	});

	test("Update web UI previews the web install, then installs with that token", async () => {
		sessionStorage.setItem(reloadGuard(NEWER_CONTRACT), "1");
		spyOn(reelvault.health, "check").mockResolvedValue(healthWith(NEWER_CONTRACT));
		const preview = spyOn(reelvault.admin, "previewUpdateInstall").mockResolvedValue(WEB_PREVIEW);
		const install = spyOn(reelvault.admin, "installUpdate").mockResolvedValue(WEB_INSTALL);

		const view = renderProvider();
		fireEvent.click(await view.findByRole("button", { name: "Update web UI" }));

		await waitFor(() => expect(install).toHaveBeenCalledTimes(1));
		expect(preview.mock.calls[0]).toEqual(["web"]);
		expect(install.mock.calls[0]).toEqual(["web", { confirmToken: "web-token" }]);
	});

	test("a failed web install stays on the screen as an alert", async () => {
		sessionStorage.setItem(reloadGuard(NEWER_CONTRACT), "1");
		spyOn(reelvault.health, "check").mockResolvedValue(healthWith(NEWER_CONTRACT));
		spyOn(reelvault.admin, "previewUpdateInstall").mockRejectedValue(
			new ReelVaultError(409, "Conflict", { code: "update.install_already_running" }, UPDATE_INSTALL_URL),
		);
		const install = spyOn(reelvault.admin, "installUpdate");

		const view = renderProvider();
		fireEvent.click(await view.findByRole("button", { name: "Update web UI" }));

		expect((await view.findByRole("alert")).textContent).toBe("An update is already in progress.");
		expect(install).not.toHaveBeenCalled();
	});
});
