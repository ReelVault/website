import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import type { RemoteAccessCheck, RemoteAccessDiagnostics } from "@reelvault/sdk/common";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/** The page must render only the server's facts: the admin resource is replaced, no checks run in the browser. */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const diagnostics: RemoteAccessDiagnostics = {
	publicUrl: "https://tv.example.com",
	bindHost: "127.0.0.1",
	checks: [
		{ id: "public-url", ok: true, code: "remote_access.public_url_set", params: { publicUrl: "https://tv.example.com" } },
		{ id: "https", ok: true, code: "remote_access.https_enabled" },
		{ id: "bind-host", ok: null, code: "remote_access.bind_loopback" },
		{ id: "trusted-proxy", ok: false, code: "remote_access.trusted_proxy_missing" },
		{ id: "reachable", ok: null, code: "remote_access.reachable_not_configured" },
	],
	generated: {
		caddy: "tv.example.com {\n\treverse_proxy 127.0.0.1:3030\n}",
		nginx: "# TLS via certbot\nproxy_pass http://127.0.0.1:3030;",
		env: "APP_PUBLIC_URL=https://tv.example.com\nAPP_TRUSTED_PROXY_COUNT=1",
	},
};

let nextDiagnostics: () => Promise<RemoteAccessDiagnostics> = () => Promise.resolve(diagnostics);
let requestCount = 0;

await mockClientResource({
	admin: {
		settings: {
			getRemoteAccessDiagnostics: () => {
				requestCount += 1;

				return nextDiagnostics();
			},
		},
	},
});
await mock.module("@/utils/toast-facade", () => ({ toast: { success: mock(), error: mock() } }));

const { RemoteAccessCard } = await import("@/pages/admin/settings/components/remote-access-card");

const writeText = mock((_text: string) => Promise.resolve());

beforeAll(() => {
	Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
});

let queryClient: QueryClient;

function renderCard() {
	return render(
		<QueryClientProvider client={queryClient}>
			<RemoteAccessCard />
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	nextDiagnostics = () => Promise.resolve(diagnostics);
	requestCount = 0;
	writeText.mockClear();
});

afterEach(() => {
	cleanup();
	queryClient.clear();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("remote access card", () => {
	test("renders translated explanations with pass, note and action-needed statuses", async () => {
		const view = renderCard();

		await waitFor(() => expect(view.getByText("Public address (APP_PUBLIC_URL) set to https://tv.example.com.")).toBeTruthy());
		expect(view.getAllByText(m.remote_access_status_ok())).toHaveLength(2);
		expect(view.getAllByText(m.remote_access_status_warn())).toHaveLength(2);
		expect(view.getByText(m.remote_access_status_fail())).toBeTruthy();
		expect(view.getByText("HTTPS is enabled: the connection is encrypted, so logins and passwords are protected.")).toBeTruthy();
		expect(
			view.getByText(
				"Behind a reverse proxy, set APP_TRUSTED_PROXY_COUNT=1; otherwise the rate limiter sees proxy addresses, not clients.",
			),
		).toBeTruthy();
		expect(view.container.textContent).not.toContain("remote_access.");
	});

	test("hides an unmapped server code instead of showing raw English", async () => {
		nextDiagnostics = () => Promise.resolve({ ...diagnostics, checks: [{ id: "future", ok: null, code: "remote_access.future_check" }] });
		const view = renderCard();

		await waitFor(() => expect(view.getByText(m.admin_settings_remote_check_unknown())).toBeTruthy());
		expect(view.container.textContent).not.toContain("remote_access.future_check");
	});

	test("copies the exact snippet shown in the selected tab", async () => {
		const view = renderCard();

		await waitFor(() => expect(view.getByRole("tab", { name: m.admin_settings_remote_tab_caddy() })).toBeTruthy());

		for (const { label, text } of [
			{ label: m.admin_settings_remote_tab_caddy(), text: diagnostics.generated.caddy },
			{ label: m.admin_settings_remote_tab_nginx(), text: diagnostics.generated.nginx },
			{ label: m.admin_settings_remote_tab_env(), text: diagnostics.generated.env },
		]) {
			writeText.mockClear();
			fireEvent.click(view.getByRole("tab", { name: label }));
			fireEvent.click(view.getByRole("button", { name: m.admin_settings_remote_copy_snippet({ label }) }));

			await waitFor(() => expect(writeText).toHaveBeenCalledWith(text));
		}
	});

	test("shows the tier the server names above its checks, without the tier marker as a row", async () => {
		const quickChecks: RemoteAccessCheck[] = [
			{ id: "deployment-tier", ok: null, code: "remote_access.deployment_tier", params: { tier: "quick" } },
			{ id: "bind-host", ok: null, code: "remote_access.bind_external", params: { bindHost: "0.0.0.0" } },
		];
		nextDiagnostics = () => Promise.resolve({ ...diagnostics, publicUrl: null, checks: quickChecks });
		const view = renderCard();

		await waitFor(() => expect(view.getByText(m.remote_access_tier_quick_title())).toBeTruthy());
		expect(view.getByText(m.remote_access_tier_quick_description())).toBeTruthy();
		expect(view.getByText("The server listens on 0.0.0.0.")).toBeTruthy();
		expect(view.queryByText(m.remote_access_tier_remote_title())).toBeNull();
		expect(view.container.textContent).not.toContain("remote_access.deployment_tier");
	});

	test("refresh asks the server again and displays the new public URL", async () => {
		const view = renderCard();

		await waitFor(() => expect(view.getByText("https://tv.example.com")).toBeTruthy());
		nextDiagnostics = () => Promise.resolve({ ...diagnostics, publicUrl: "https://new.example.com" });
		fireEvent.click(view.getByRole("button", { name: m.admin_settings_remote_refresh() }));

		await waitFor(() => expect(requestCount).toBe(2));
		expect(view.getByText("https://new.example.com")).toBeTruthy();
	});

	test("shows the failure state and retries the query", async () => {
		nextDiagnostics = () => Promise.reject(new Error("server offline"));
		const view = renderCard();

		await waitFor(() => expect(view.getByText(m.admin_settings_remote_diagnostics_failed())).toBeTruthy());
		nextDiagnostics = () => Promise.resolve(diagnostics);
		fireEvent.click(view.getByRole("button", { name: m.common_try_again() }));

		await waitFor(() => expect(view.getByText("https://tv.example.com")).toBeTruthy());
		expect(requestCount).toBe(2);
	});

	test("a failed manual refresh keeps the card built from the cached diagnostics", async () => {
		const view = renderCard();

		await waitFor(() => expect(view.getByText("https://tv.example.com")).toBeTruthy());
		nextDiagnostics = () => Promise.reject(new Error("server offline"));
		fireEvent.click(view.getByRole("button", { name: m.admin_settings_remote_refresh() }));

		await waitFor(() => expect(requestCount).toBe(2));
		expect(view.getByText("https://tv.example.com")).toBeTruthy();
		expect(view.getByText(m.admin_settings_remote_checks_heading())).toBeTruthy();
		expect(view.queryByText(m.admin_settings_remote_diagnostics_failed())).toBeNull();
	});

	test("shows a loading state while the request is pending", () => {
		const pending = Promise.withResolvers<RemoteAccessDiagnostics>();
		nextDiagnostics = () => pending.promise;
		const view = renderCard();

		expect(view.getByText(m.admin_settings_checking_remote_config())).toBeTruthy();
	});

	test("shows an empty state when the server reports no checks", async () => {
		nextDiagnostics = () => Promise.resolve({ ...diagnostics, checks: [] });
		const view = renderCard();

		await waitFor(() => expect(view.getByText(m.admin_settings_remote_no_checks())).toBeTruthy());
	});

	test("explains the LAN, Tailscale then proxy order and links to the guide", async () => {
		const view = renderCard();

		await waitFor(() => expect(view.getByText(m.admin_settings_remote_guide_order())).toBeTruthy());
		expect(view.getByText(m.admin_settings_remote_guide_warning())).toBeTruthy();
		expect(view.getByRole("link", { name: m.admin_settings_remote_guide_docs() }).getAttribute("href")).toBe(
			"https://reelvault.org/guide/remote-access",
		);
		expect(view.getByRole("link", { name: m.admin_settings_remote_guide_tailscale_link() }).getAttribute("href")).toBe(
			"https://tailscale.com",
		);
	});
});
