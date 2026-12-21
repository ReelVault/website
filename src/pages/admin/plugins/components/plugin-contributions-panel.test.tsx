import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import type { PluginContributionsView } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

// React reads browser event support on load, so the DOM must exist before it is imported.
ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, render, waitFor, within } = await import("@testing-library/react");

const PLUGIN_ID = "org.example.contributions";
const EVENTS_ROW = /Events/;
const ROUTES_ROW = /Routes/;
const HOOKS_ROW = /Hooks/;
const PROVIDERS_ROW = /Providers/;
const RESET_LABEL = /Resets in/;
const CONTRIBUTION_LABELS = ["Routes", "Events", "Jobs", "Operations", "Providers", "Services", "Hooks", "Access policies"];

/** A plugin declaring every manifest contribution kind; hooks and access policies are runtime-only. */
const declared: PluginContributionsView["declared"] = {
	routes: [{ method: "GET", path: "/search", access: "user" }],
	events: ["search.started", "search.finished"],
	jobs: ["catalog.refresh", "library.scan", "preview.warm"],
	operations: [{ id: "search.query", phase: "around" }],
	providers: [
		{ id: "example", kind: "metadata" },
		{ id: "example-subtitles", kind: "subtitles" },
	],
	services: [{ id: "search", version: "1.0.0" }],
	hooks: [],
	accessPolicies: [],
};

const runtime: PluginContributionsView["declared"] = {
	...declared,
	events: [],
	hooks: ["search.before"],
	accessPolicies: ["stream", "download"],
};

const view: PluginContributionsView = {
	declared,
	runtime,
	quotas: {
		declared: { storageBytes: 5_242_880, httpRequestsPerMinute: 60, cpuMsPerCall: 200, memoryBytes: 1_048_576 },
		usage: { storageBytes: 1536, httpRequests: 12, httpResetSeconds: 42 },
	},
};

const emptySummary: PluginContributionsView["declared"] = {
	routes: [],
	events: [],
	jobs: [],
	operations: [],
	providers: [],
	services: [],
	hooks: [],
	accessPolicies: [],
};

let nextView: () => Promise<PluginContributionsView> = () => Promise.resolve(view);

await mockClientResource({
	admin: {
		plugins: {
			getContributions: () => nextView(),
		},
	},
});

const { PluginContributionsPanel } = await import("@/pages/admin/plugins/components/plugin-contributions-panel");

let queryClient: QueryClient;

function renderPanel() {
	return render(
		<QueryClientProvider client={queryClient}>
			<PluginContributionsPanel pluginId={PLUGIN_ID} />
		</QueryClientProvider>,
	);
}

beforeEach(() => {
	queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	nextView = () => Promise.resolve(view);
});

afterEach(() => {
	overwriteGetLocale(() => "en");
	cleanup();
	queryClient.clear();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("plugin contributions panel", () => {
	test("shows the declared and runtime count of every contribution kind", async () => {
		const rendered = renderPanel();

		await waitFor(() => expect(rendered.getByRole("row", { name: EVENTS_ROW })).toBeTruthy());
		expect(rendered.getByRole("columnheader", { name: "Declared" })).toBeTruthy();
		expect(rendered.getByRole("columnheader", { name: "Runtime" })).toBeTruthy();

		for (const label of CONTRIBUTION_LABELS) {
			expect(rendered.getByRole("row", { name: new RegExp(label) })).toBeTruthy();
		}

		const eventsRow = rendered.getByRole("row", { name: EVENTS_ROW });
		expect(within(eventsRow).getByText("2")).toBeTruthy();
		expect(within(eventsRow).getByText("0")).toBeTruthy();

		const hooksRow = rendered.getByRole("row", { name: HOOKS_ROW });
		expect(within(hooksRow).getByText("0")).toBeTruthy();
		expect(within(hooksRow).getByText("1")).toBeTruthy();

		const providersRow = rendered.getByRole("row", { name: PROVIDERS_ROW });
		expect(within(providersRow).getAllByText("2")).toHaveLength(2);

		const routesRow = rendered.getByRole("row", { name: ROUTES_ROW });
		expect(within(routesRow).getAllByText("1")).toHaveLength(2);
	});

	test("shows declared route, provider and operation details plus CPU and memory quotas", async () => {
		const rendered = renderPanel();

		await waitFor(() => expect(rendered.getByText("GET /search · user")).toBeTruthy());
		expect(rendered.getByText("example · metadata")).toBeTruthy();
		expect(rendered.getByText("example-subtitles · subtitles")).toBeTruthy();
		expect(rendered.getByText("search.query · around")).toBeTruthy();
		expect(rendered.getByText("CPU & memory per call")).toBeTruthy();
		expect(rendered.getByText("200 ms · 1 MB")).toBeTruthy();
	});

	test("shows the registered runtime names of runtime-only contributions", async () => {
		const rendered = renderPanel();

		await waitFor(() => expect(rendered.getByRole("heading", { name: "Registered hooks" })).toBeTruthy());
		expect(rendered.getByText("search.before")).toBeTruthy();
		expect(rendered.getByRole("heading", { name: "Access policies" })).toBeTruthy();
		expect(rendered.getByText("stream")).toBeTruthy();
		expect(rendered.getByText("download")).toBeTruthy();
	});

	test("shows the runtime-only names under the Polish labels", async () => {
		overwriteGetLocale(() => "pl");
		const rendered = renderPanel();

		await waitFor(() => expect(rendered.getByRole("heading", { name: "Zarejestrowane hooki" })).toBeTruthy());
		expect(rendered.getByText("search.before")).toBeTruthy();
		expect(rendered.getByRole("heading", { name: "Polityki dostępu" })).toBeTruthy();
		expect(rendered.getByText("stream")).toBeTruthy();
		expect(rendered.getByText("download")).toBeTruthy();
	});

	test("shows quota use against the declared limits and the HTTP window reset", async () => {
		const rendered = renderPanel();

		await waitFor(() => expect(rendered.getByText("1.5 KB of 5 MB")).toBeTruthy());
		expect(rendered.getByText("12 of 60 per minute")).toBeTruthy();
		expect(rendered.getByText("Resets in 42s")).toBeTruthy();
	});

	test("shows an empty state when the plugin declares and registers nothing", async () => {
		nextView = () =>
			Promise.resolve({
				declared: emptySummary,
				runtime: emptySummary,
				quotas: { usage: { storageBytes: 0, httpRequests: 0 } },
			});
		const rendered = renderPanel();

		await waitFor(() => expect(rendered.getByText("No contributions")).toBeTruthy());
		expect(rendered.getByText("0 Bytes, no declared limit")).toBeTruthy();
		expect(rendered.getByText("0 this minute")).toBeTruthy();
		expect(rendered.queryByRole("table")).toBeNull();
		expect(rendered.queryByRole("heading", { name: "Registered hooks" })).toBeNull();
		expect(rendered.queryByRole("heading", { name: "Access policies" })).toBeNull();
		expect(rendered.queryByText(RESET_LABEL)).toBeNull();
	});
});
