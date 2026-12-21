import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import type { AccountRole, AdminUpdateInstallResponse, MaintenancePreviewResponse } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { Viewer } from "@/client/hooks/use-viewer";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { SESSION, viewerFixture } from "@/test-utils/viewer-fixture";
import { restoreViewerStub, stubViewer } from "@/test-utils/viewer-stub";

/**
 * The page and the server speak one API contract. A page newer than the server keeps working. A server newer than the
 * page reloads once for a newer bundle, then shows a banner. Only a server whose minimum web contract is newer than the
 * page blocks it, behind one action that installs the web UI.
 */

ensureDom();

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { ReelVaultError } = await import("@reelvault/sdk/client");
const { reelvault } = await import("@/client/client");
const { API_CONTRACT_VERSION } = await import("@/components/providers/api-contract.utils");
const { API_CONTRACT_VERSION: SDK_API_CONTRACT_VERSION } = await import("@reelvault/sdk/common/contract/version");
const { ApiContractProvider } = await import("@/components/providers/api-contract-provider");

overwriteGetLocale(() => "en");

const UPDATE_INSTALL_URL = "/v1/admin/update/install";
const NEWER_CONTRACT = "2.0.0";
const CONTRACT_LINE_PATTERN = /^\d+\.\d+\.0$/;

const WEB_PREVIEW: MaintenancePreviewResponse = {
	plan: { kind: "reset", items: [], changed: 0, invalid: 0, restartRequired: false },
	confirmToken: "web-token",
	expiresAt: "2026-01-01T00:02:00.000Z",
	operationId: "op-web",
};

const WEB_INSTALL: AdminUpdateInstallResponse = { started: true, target: "web", version: "1.5.0" };

/** A viewer whose server speaks `apiContractVersion` and refuses pages older than `minWebVersion`. */
function viewerWith(apiContractVersion: string, minWebVersion = "1.6.0", role: AccountRole = "user"): Viewer {
	const base = viewerFixture();

	return {
		...base,
		server: { ...base.server, apiContractVersion, minWebVersion },
		session: { ...SESSION, user: { ...SESSION.user, role }, permissions: role === "admin" ? ["admin.access"] : [] },
	};
}

/** The guard the provider sets before it reloads once for a server it cannot yet run against. */
function reloadGuard(serverContract: string): string {
	return `reelvault:api-contract-reload:development:${serverContract}`;
}

function renderProvider() {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

	return render(
		<QueryClientProvider client={queryClient}>
			<ApiContractProvider>
				<div data-testid="app">app shell</div>
			</ApiContractProvider>
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	sessionStorage.clear();
});

afterEach(() => {
	restoreViewerStub();
	cleanup();
	mock.restore();
});

registerDomSuite();

const BANNER_TEXT = `This web UI (API ${API_CONTRACT_VERSION}) is older than the server (API ${NEWER_CONTRACT}). Some features may not work until it is updated.`;

describe("API contract check", () => {
	test("the page speaks the SDK's current contract, the value GET /server reports", () => {
		expect(API_CONTRACT_VERSION).toBe(SDK_API_CONTRACT_VERSION);
		expect(API_CONTRACT_VERSION).toMatch(CONTRACT_LINE_PATTERN);
	});

	test("a server on the same contract is accepted without a reload or a banner", async () => {
		stubViewer(viewerWith(API_CONTRACT_VERSION));

		const view = renderProvider();
		await waitFor(() => expect(view.getByTestId("app").textContent).toBe("app shell"));

		expect(sessionStorage.length).toBe(0);
		expect(view.queryByRole("status")).toBeNull();
	});

	test("a page newer than the server is accepted without a reload or a banner", async () => {
		stubViewer(viewerWith("1.3.0"));

		const view = renderProvider();
		await waitFor(() => expect(view.getByTestId("app").textContent).toBe("app shell"));

		expect(sessionStorage.length).toBe(0);
		expect(view.queryByRole("status")).toBeNull();
	});

	test("a server on a newer contract reloads once before it shows a banner", async () => {
		stubViewer(viewerWith(NEWER_CONTRACT));

		const view = renderProvider();

		await waitFor(() => expect(sessionStorage.getItem(reloadGuard(NEWER_CONTRACT))).toBe("1"));
		expect(view.getByTestId("app").textContent).toBe("app shell");
	});

	test("a newer server, once the reload has been tried, shows a banner and keeps the app usable", async () => {
		sessionStorage.setItem(reloadGuard(NEWER_CONTRACT), "1");
		stubViewer(viewerWith(NEWER_CONTRACT));

		const view = renderProvider();

		expect((await view.findByRole("status")).textContent).toContain(BANNER_TEXT);
		expect(view.getByTestId("app").textContent).toBe("app shell");
	});

	test("a signed-in user without the admin role gets the banner without an update button", async () => {
		sessionStorage.setItem(reloadGuard(NEWER_CONTRACT), "1");
		stubViewer(viewerWith(NEWER_CONTRACT));

		const view = renderProvider();
		await view.findByRole("status");

		expect(view.queryByRole("button", { name: "Update web UI" })).toBeNull();
	});

	test("a contract that cannot be ordered against the page shows the banner after the reload", async () => {
		sessionStorage.setItem(reloadGuard("custom-build"), "1");
		stubViewer(viewerWith("custom-build"));

		const view = renderProvider();

		await view.findByRole("status");
		expect(view.getByTestId("app").textContent).toBe("app shell");
	});

	test("a server that no longer serves a page this old blocks it behind one update action", async () => {
		sessionStorage.setItem(reloadGuard(NEWER_CONTRACT), "1");
		stubViewer(viewerWith(NEWER_CONTRACT, NEWER_CONTRACT));

		const view = renderProvider();

		await view.findByText(
			`This web UI (API ${API_CONTRACT_VERSION}) is older than the server (API ${NEWER_CONTRACT}). Update the web UI to continue.`,
		);
		expect(view.queryByTestId("app")).toBeNull();
		expect(view.getByRole("button", { name: "Update web UI" })).toBeDefined();
		expect(view.getByRole("button", { name: "Try again" })).toBeDefined();
	});

	test("the banner's Update web UI previews the web install, then installs with that token", async () => {
		sessionStorage.setItem(reloadGuard(NEWER_CONTRACT), "1");
		stubViewer(viewerWith(NEWER_CONTRACT, "1.6.0", "admin"));
		const preview = spyOn(reelvault.admin.settings, "previewUpdateInstall").mockResolvedValue(WEB_PREVIEW);
		const install = spyOn(reelvault.admin.settings, "installUpdate").mockResolvedValue(WEB_INSTALL);

		const view = renderProvider();
		fireEvent.click(await view.findByRole("button", { name: "Update web UI" }));

		await waitFor(() => expect(install).toHaveBeenCalledTimes(1));
		expect(preview.mock.calls[0]).toEqual(["web"]);
		expect(install.mock.calls[0]).toEqual(["web", { confirmToken: "web-token" }]);
	});

	test("a failed web install stays next to the banner as an alert", async () => {
		sessionStorage.setItem(reloadGuard(NEWER_CONTRACT), "1");
		stubViewer(viewerWith(NEWER_CONTRACT, "1.6.0", "admin"));
		spyOn(reelvault.admin.settings, "previewUpdateInstall").mockRejectedValue(
			new ReelVaultError(409, "Conflict", { code: "update.install_already_running" }, UPDATE_INSTALL_URL),
		);
		const install = spyOn(reelvault.admin.settings, "installUpdate");

		const view = renderProvider();
		fireEvent.click(await view.findByRole("button", { name: "Update web UI" }));

		expect((await view.findByRole("alert")).textContent).toBe("An update is already in progress.");
		expect(install).not.toHaveBeenCalled();
	});
});
