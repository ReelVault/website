import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { PluginAdminStatus } from "@reelvault/sdk/common";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

// React reads browser event support on load, so the DOM must exist before it is imported.
ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render } = await import("@testing-library/react");

const CARD_CONSENT = /Webhook Plugin needs consent\. Open its settings/;

await mockRouter();

const { PluginCard } = await import("@/pages/admin/plugins/components/plugin-card");

afterEach(() => {
	cleanup();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("installed plugin card", () => {
	test("points a consent-required failure at the approval flow and explains capability badges", () => {
		const plugin: PluginAdminStatus = {
			id: "org.example.no-consent",
			name: "Webhook Plugin",
			version: "1.0.0",
			state: "failed",
			failurePhase: "activation",
			providers: 0,
			subtitleProviders: 0,
			jobs: 0,
			capabilities: ["httpPublicRoute"],
			errorCode: "plugin.consent_required",
			updateAvailable: false,
			reloadCount: 0,
			restartRecommended: false,
		};
		const view = render(
			<PluginCard plugin={plugin} isBusy={false} onEnable={() => undefined} onDisable={() => undefined} onReload={() => undefined} />,
		);

		expect(view.getByText(CARD_CONSENT)).toBeTruthy();
		expect(view.getByText("httpPublicRoute").title).toBe("Adds HTTP routes reachable without authentication.");
	});

	test("the selection checkbox is named by the plugin, while its visible label stays short", () => {
		const plugin: PluginAdminStatus = {
			id: "org.example.webhook",
			name: "Webhook Plugin",
			version: "1.0.0",
			updateAvailable: false,
			reloadCount: 0,
			restartRecommended: false,
			state: "disabled",
			providers: 0,
			subtitleProviders: 0,
			jobs: 0,
			capabilities: [],
		};
		const view = render(
			<PluginCard
				plugin={plugin}
				isBusy={false}
				onEnable={() => undefined}
				onDisable={() => undefined}
				onReload={() => undefined}
				onToggleSelect={() => undefined}
			/>,
		);

		expect(view.getByRole("checkbox", { name: "Select plugin Webhook Plugin" })).toBeTruthy();
		expect(view.queryByRole("checkbox", { name: "Select" })).toBeNull();
	});

	test("a refusal shared by several actions is explained only once", () => {
		const denied = { allowed: false, code: "plugin.incompatible" } as const;
		const plugin: PluginAdminStatus = {
			id: "org.example.blocked",
			name: "Blocked Plugin",
			version: "1.0.0",
			updateAvailable: false,
			reloadCount: 0,
			restartRecommended: false,
			state: "failed",
			providers: 0,
			subtitleProviders: 0,
			jobs: 0,
			capabilities: [],
			actions: {
				install: denied,
				edit: denied,
				manage: denied,
				delete: denied,
			},
		};
		const view = render(
			<PluginCard plugin={plugin} isBusy={false} onEnable={() => undefined} onDisable={() => undefined} onReload={() => undefined} />,
		);

		expect(view.getAllByText("This plugin cannot be changed in its current state.")).toHaveLength(1);
	});
});
