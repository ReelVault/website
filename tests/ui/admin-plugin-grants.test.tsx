import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { PluginAdminStatus, PluginGrantView } from "@reelvault/sdk/common";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

// React reads browser event support on load, so the DOM must exist before it is imported.
ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, screen, within } = await import("@testing-library/react");

const calls = { approve: [] as object[], revoke: 0 };

const EVENT_REASON = /eventHandler — observe library events/;
const PUBLIC_REASON = /httpPublicRoute — accept public webhooks/;
const REFERENCE_LINK = /Capability reference/;
const CONSENT_EXPLANATION = /needs administrator consent\. Review its capabilities/;
const NOT_SANDBOX = /not a sandbox/;
const APPROVED_BY = /Approved by admin-1/;
const CARD_CONSENT = /Webhook Plugin needs consent\. Open its settings/;

const baseGrant: PluginGrantView = {
	pluginId: "org.example.grants",
	apiVersion: 2,
	capabilities: ["eventHandler", "httpPublicRoute"],
	permissions: [
		{ name: "eventHandler", reason: "observe library events" },
		{ name: "httpPublicRoute", reason: "accept public webhooks" },
	],
	currentHash: "approved-hash",
	status: "consent_required",
	grant: null,
	actions: {
		approve: { allowed: true },
		revoke: { allowed: false, reason: "plugin.consent_not_granted" },
	},
};

const state = {
	grant: baseGrant,
	isApproving: false,
	isRevoking: false,
	approve: (body: object) => {
		calls.approve.push(body);

		return Promise.resolve();
	},
	revoke: () => {
		calls.revoke += 1;

		return Promise.resolve();
	},
	grantQuery: { isLoading: false, isError: false, error: null, refetch: () => Promise.resolve() },
};

await mock.module("@/client/hooks/use-admin-plugin-grant", () => ({ useAdminPluginGrant: () => state }));

const { mockRouter } = await import("./test-harness");
await mockRouter();

const { PluginGrantPanel } = await import("@/pages/admin/plugins/components/plugin-grant-panel");
const { PluginCard } = await import("@/pages/admin/plugins/components/plugin-card");

function resetState() {
	state.grant = baseGrant;
	state.isApproving = false;
	state.isRevoking = false;
	calls.approve = [];
	calls.revoke = 0;
}

afterEach(() => {
	resetState();
	cleanup();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("plugin grant panel", () => {
	test("shows human-readable capabilities, permission reasons and the capability reference", () => {
		const view = render(<PluginGrantPanel pluginId={baseGrant.pluginId} errorCode="plugin.consent_required" />);

		expect(view.getByText("Receives server events such as library and playback changes.")).toBeTruthy();
		expect(view.getByText("Adds HTTP routes reachable without authentication.")).toBeTruthy();
		expect(view.getByText(EVENT_REASON)).toBeTruthy();
		expect(view.getByText(PUBLIC_REASON)).toBeTruthy();
		expect(view.getByRole("link", { name: REFERENCE_LINK }).getAttribute("href")).toBe(
			"https://reelvault.org/reference/plugin/generated/capabilities",
		);
	});

	test("explains consent-required failures and states that plugins are trusted in-process code", () => {
		const view = render(<PluginGrantPanel pluginId={baseGrant.pluginId} errorCode="plugin.consent_required" />);

		expect(view.getByText("Approval required before activation")).toBeTruthy();
		expect(view.getByText(CONSENT_EXPLANATION)).toBeTruthy();
		expect(view.getByText("Trusted in-process code")).toBeTruthy();
		expect(view.getByText(NOT_SANDBOX)).toBeTruthy();
		expect(view.getByText("Approval required")).toBeTruthy();
		expect(view.getByText("No stored approval")).toBeTruthy();
	});

	test("approves all declared capabilities after confirmation and keeps revoke gated by the server decision", async () => {
		const view = render(<PluginGrantPanel pluginId={baseGrant.pluginId} />);
		const revoke = view.getByRole("button", { name: "Revoke consent" }) as HTMLButtonElement;
		expect(revoke.disabled).toBe(true);
		expect(revoke.title).toBe("The plugin has not been granted consent.");

		fireEvent.click(await view.findByRole("button", { name: "Approve" }));
		const dialog = await screen.findByRole("alertdialog");
		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
			await Promise.resolve();
		});

		expect(calls.approve).toEqual([{}]);
	});

	test("shows a granted hash match and revokes only after confirmation", async () => {
		state.grant = {
			...baseGrant,
			status: "granted",
			grant: {
				pluginId: baseGrant.pluginId,
				capabilities: baseGrant.capabilities,
				permissionsHash: "approved-hash",
				approvedAt: "2026-11-30T10:00:00.000Z",
				approvedBy: "admin-1",
				legacy: false,
				revokedAt: null,
			},
			actions: {
				approve: { allowed: false, reason: "permission.denied" },
				revoke: { allowed: true },
			},
		};
		const view = render(<PluginGrantPanel pluginId={baseGrant.pluginId} />);

		expect(view.getByText("Approved")).toBeTruthy();
		expect(view.getByText("Matches the approved declarations")).toBeTruthy();
		expect(view.getByText(APPROVED_BY)).toBeTruthy();
		const approve = view.getByRole("button", { name: "Approve" }) as HTMLButtonElement;
		expect(approve.disabled).toBe(true);
		expect(approve.title).toBe("You do not have permission to perform this action.");

		fireEvent.click(await view.findByRole("button", { name: "Revoke consent" }));
		const dialog = await screen.findByRole("alertdialog");
		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Revoke consent" }));
			await Promise.resolve();
		});

		expect(calls.revoke).toBe(1);
	});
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
		};
		const view = render(
			<PluginCard plugin={plugin} isBusy={false} onEnable={() => undefined} onDisable={() => undefined} onReload={() => undefined} />,
		);

		expect(view.getByText(CARD_CONSENT)).toBeTruthy();
		expect(view.getByText("httpPublicRoute").title).toBe("Adds HTTP routes reachable without authentication.");
	});
});
