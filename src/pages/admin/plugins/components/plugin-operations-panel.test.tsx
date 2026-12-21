import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { PluginOperationStatsView } from "@reelvault/sdk/client";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

// React reads browser event support on load, so the DOM must exist before it is imported.
ensureDom();
overwriteGetLocale(() => "en");

const { act, cleanup, fireEvent, render, screen, within } = await import("@testing-library/react");

const AROUND_ROW = /search\.query.*Around/;
const RETRY_BUTTON = /Try again/;

const PLUGIN_ID = "org.example.search";
const baseView: PluginOperationStatsView = {
	stats: [
		{
			pluginId: PLUGIN_ID,
			operation: "search.query",
			phase: "around",
			failures: 4,
			lastFailureAtMs: Date.parse("2026-11-30T10:00:00.000Z"),
			circuitState: "open",
			skipped: 2,
		},
		{
			pluginId: PLUGIN_ID,
			operation: "search.query",
			phase: "before",
			failures: 0,
			lastFailureAtMs: null,
			circuitState: "closed",
			skipped: 0,
		},
	],
	actions: { reset: { allowed: true } },
};

const state = {
	view: baseView as PluginOperationStatsView | undefined,
	isResetting: false,
	statsQuery: { isLoading: false, isError: false, error: null as Error | null, refetch: () => Promise.resolve() },
};

const calls: object[] = [];

await mock.module("@/client/hooks/use-admin-plugin-operations", () => ({
	useAdminPluginOperations: () => ({
		statsQuery: state.statsQuery,
		view: state.view,
		isResetting: state.isResetting,
		reset: (body: object) => {
			calls.push(body);

			return Promise.resolve(baseView);
		},
	}),
}));

const { mockRouter } = await import("@/test-utils/test-harness");
await mockRouter();

const { PluginOperationsPanel } = await import("@/pages/admin/plugins/components/plugin-operations-panel");

function resetState() {
	state.view = baseView;
	state.isResetting = false;
	state.statsQuery = { isLoading: false, isError: false, error: null, refetch: () => Promise.resolve() };
	calls.splice(0);
}

afterEach(() => {
	resetState();
	cleanup();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("plugin operations panel", () => {
	test("shows the circuit table with translated phases and states", () => {
		const view = render(<PluginOperationsPanel pluginId={PLUGIN_ID} />);

		expect(view.getByText("Operation")).toBeTruthy();
		expect(view.getByText("Circuit")).toBeTruthy();
		const row = view.getByRole("row", { name: AROUND_ROW });
		expect(within(row).getByText("Around")).toBeTruthy();
		expect(within(row).getByText("Open")).toBeTruthy();
		expect(within(row).getByText("4")).toBeTruthy();
		expect(within(row).getByText("2")).toBeTruthy();
		expect(view.getByText("Never")).toBeTruthy();
	});

	test("resets every circuit only after confirmation", async () => {
		const view = render(<PluginOperationsPanel pluginId={PLUGIN_ID} />);

		fireEvent.click(await view.findByRole("button", { name: "Reset circuits" }));
		const dialog = await screen.findByRole("alertdialog");
		await act(async () => {
			fireEvent.click(within(dialog).getByRole("button", { name: "Reset circuits" }));
			await Promise.resolve();
		});

		expect(calls).toEqual([{}]);
	});

	test("gates reset by the server decision and explains why it is disabled", () => {
		state.view = { ...baseView, actions: { reset: { allowed: false, code: "permission.denied" } } };
		const view = render(<PluginOperationsPanel pluginId={PLUGIN_ID} />);
		const button = view.getByRole("button", { name: "Reset circuits" }) as HTMLButtonElement;

		expect(button.disabled).toBe(true);
		expect(button.title).toBe("You don't have permission to do this.");
	});

	test("shows an empty state when nothing has been tracked", () => {
		state.view = { stats: [], actions: { reset: { allowed: true } } };
		const view = render(<PluginOperationsPanel pluginId={PLUGIN_ID} />);

		expect(view.getByText("No recorded operations")).toBeTruthy();
		const button = view.getByRole("button", { name: "Reset circuits" }) as HTMLButtonElement;
		expect(button.disabled).toBe(true);
		expect(button.title).toBe("There are no circuits to reset.");
	});

	test("reports a load failure with a retry", () => {
		state.view = undefined;
		state.statsQuery = { isLoading: false, isError: true, error: new Error("offline"), refetch: () => Promise.resolve() };
		const view = render(<PluginOperationsPanel pluginId={PLUGIN_ID} />);

		expect(view.getByText("Could not load operation counters")).toBeTruthy();
		expect(view.getByRole("button", { name: RETRY_BUTTON })).toBeTruthy();
	});
});
