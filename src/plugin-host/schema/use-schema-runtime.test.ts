import { afterEach, beforeAll, describe, expect, mock, spyOn, test } from "bun:test";

import type { PluginSchemaFieldNode, PluginUiContext, PluginUiSchemaSurface } from "@reelvault/sdk/plugin";
import type { ReactNode } from "react";

import { detach } from "@/lib/detach";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { toast } from "@/utils/toast-facade";

import type { SchemaScope } from "./binding";
import type { SchemaRuntime } from "./use-schema-runtime";

/**
 * A schema-declared navigate action is untrusted: only root-relative app paths
 * may reach the router, and it receives the trimmed path.
 */

beforeAll(() => ensureDom());
registerDomSuite(() => mock.restore());

const router = await import("@tanstack/react-router");
const navigateMock = mock((_options: Record<string, unknown>) => Promise.resolve());
await mock.module("@tanstack/react-router", () => ({
	...router,
	useNavigate: () => navigateMock,
}));

const dialogContext = await import("@/plugin-host/plugin-dialog-context");
await mock.module("@/plugin-host/plugin-dialog-context", () => ({
	...dialogContext,
	usePluginDialogController: () => ({ openDialog: mock(), closeDialog: mock() }),
}));

const uiHooks = await import("@/client/hooks/use-plugin-ui");
await mock.module("@/client/hooks/use-plugin-ui", () => ({
	...uiHooks,
}));

const callMock = mock((_pluginId: string, _path: string, _options?: unknown): Promise<unknown> => Promise.resolve(undefined));

await mock.module("@/client/client", () => ({
	reelvault: { plugins: { call: callMock } },
}));

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { createElement } = await import("react");
const { useSchemaRuntime } = await import("@/plugin-host/schema/use-schema-runtime");

const CONTEXT: PluginUiContext = {
	protocolVersion: 1,
	pluginId: "fixture",
	params: {},
	locale: "en",
	theme: "light",
	apiBaseUrl: "",
};
const SCHEMA: PluginUiSchemaSurface = { body: [] };
const SCOPE: SchemaScope = { form: {}, data: {}, context: CONTEXT };

/** Inert fixture value: a `javascript:` href that must be refused, never executed (assembled so href-linting does not flag test data). */
const SCRIPT_URL = ["javascript", "alert(1)"].join(":");

afterEach(() => {
	cleanup();
	navigateMock.mockClear();
	callMock.mockClear();
	callMock.mockImplementation(() => Promise.resolve(undefined));
});

function createTestClient() {
	return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function renderRuntime(schema: PluginUiSchemaSurface = SCHEMA, client = createTestClient()) {
	return renderHook(() => useSchemaRuntime("fixture", schema, CONTEXT, undefined), {
		wrapper: ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children),
	});
}

/** Number of plugin calls to one path (calls are `[pluginId, path, options]`). */
function callsTo(path: string): number {
	return callMock.mock.calls.filter((call) => call[1] === path).length;
}

/** Fire-and-forget action call for tests that do not observe the returned promise. */
function fireAction(runtime: SchemaRuntime, action: Parameters<SchemaRuntime["runAction"]>[0], scope: SchemaScope) {
	detach(Promise.resolve(runtime.runAction(action, scope)));
}

const VALIDATION_SCHEMA: PluginUiSchemaSurface = {
	body: [
		{ type: "field", name: "title", input: "text", label: "Title", required: true },
		{ type: "field", name: "count", input: "number", label: "Count", required: true, min: 1, max: 10 },
		{ type: "field", name: "mode", input: "select", label: "Mode", required: true, options: [{ label: "A", value: "a" }] },
		{ type: "field", name: "enabled", input: "switch", label: "Enabled", required: true },
	],
};

describe("schema runtime navigate action", () => {
	test("follows root-relative app paths", () => {
		const { result } = renderRuntime();

		act(() => fireAction(result.current, { type: "navigate", to: "/fixture" }, SCOPE));

		expect(navigateMock).toHaveBeenCalledWith({ href: "/fixture" });
	});

	test("hands the router the trimmed path, not the raw destination", () => {
		const { result } = renderRuntime();

		act(() => fireAction(result.current, { type: "navigate", to: "  /fixture  " }, SCOPE));

		expect(navigateMock).toHaveBeenCalledWith({ href: "/fixture" });
	});

	test("refuses external, protocol-relative and scheme destinations", () => {
		const { result } = renderRuntime();

		for (const to of ["https://evil.example/phish", "//evil.example", SCRIPT_URL, "/\\evil.example", "fixture"]) {
			act(() => fireAction(result.current, { type: "navigate", to }, SCOPE));
		}

		expect(navigateMock).not.toHaveBeenCalled();
	});
});

const scopeWith = (form: Record<string, unknown>): SchemaScope => ({ form, data: {}, context: CONTEXT });

describe("schema runtime submit validation", () => {
	const submitAction = { type: "submit", path: "/fixture/submit" } as const;

	test("blocks submit while a required text field is blank and names it", () => {
		const { result } = renderRuntime(VALIDATION_SCHEMA);

		act(() => {
			fireAction(result.current, submitAction, scopeWith({ title: "  ", count: 5, mode: "a" }));
		});

		expect(callMock).not.toHaveBeenCalled();
		expect(result.current.dataErrors.validation).toContain("Title");
	});

	test("blocks submit when a required number is outside its declared range", () => {
		const { result } = renderRuntime(VALIDATION_SCHEMA);

		act(() => {
			fireAction(result.current, submitAction, scopeWith({ title: "x", count: 99, mode: "a" }));
		});

		expect(callMock).not.toHaveBeenCalled();
		expect(result.current.dataErrors.validation).toContain("Count");
	});

	test("an optional number outside min/max is blocked with a per-field error that clears once fixed", () => {
		const schema: PluginUiSchemaSurface = {
			body: [{ type: "field", name: "volume", input: "number", label: "Volume", min: 0, max: 100 }],
		};
		const { result } = renderRuntime(schema);

		act(() => result.current.setField("volume", 150));
		act(() => {
			fireAction(result.current, submitAction, result.current.scope);
		});

		expect(callMock).not.toHaveBeenCalled();
		expect(result.current.fieldErrors.volume).toContain("100");
		expect(result.current.dataErrors.validation).toContain("Volume");

		act(() => result.current.setField("volume", 50));
		expect(result.current.fieldErrors.volume).toBeUndefined();
		expect(result.current.dataErrors.validation).toBeUndefined();
	});

	test("sends the submit once required fields are valid; a switch always has a value", async () => {
		const { result } = renderRuntime(VALIDATION_SCHEMA);

		act(() => {
			fireAction(result.current, submitAction, scopeWith({ title: "x", count: 5, mode: "a" }));
		});

		await waitFor(() => expect(callMock).toHaveBeenCalledTimes(1));
		expect(result.current.dataErrors.validation ?? "").toBe("");
	});

	test("mount actions never mutate: submit, call, delete and navigate are skipped on mount", async () => {
		const schema: PluginUiSchemaSurface = {
			body: [],
			onMount: [
				{ type: "submit", path: "/fixture/submit" },
				{ type: "call", path: "/fixture/call", method: "POST" },
				{ type: "delete", path: "/fixture/item/1" },
				{ type: "navigate", to: "/fixture" },
			],
		};
		const { result } = renderRuntime(schema);

		// Give the detached mount pass a tick to (not) fire anything.
		await waitFor(() => expect(result.current.dataLoading).toBe(false));
		expect(callMock).not.toHaveBeenCalled();
		expect(navigateMock).not.toHaveBeenCalled();

		// The same call still runs when the user triggers it explicitly.
		act(() => fireAction(result.current, { type: "call", path: "/fixture/call", method: "POST" }, SCOPE));
		await waitFor(() => expect(callMock).toHaveBeenCalledTimes(1));
	});

	test("a refresh mount action does not duplicate the mount load", async () => {
		const schema: PluginUiSchemaSurface = {
			body: [],
			data: { items: { path: "/fixture/items" } },
			onMount: [{ type: "refresh" }],
		};
		callMock.mockImplementation(() => Promise.resolve({ items: [] }));
		const { result } = renderRuntime(schema);

		// The mount load and the refresh action resolve the same snapshot, so the
		// cache serves one request instead of the loader firing both.
		await waitFor(() => expect(result.current.scope.data.items).toEqual({ items: [] }));
		expect(callMock).toHaveBeenCalledTimes(1);
	});

	test("a required field hidden by its condition does not block submit", async () => {
		const schema: PluginUiSchemaSurface = {
			body: [
				{ type: "field", name: "hide", input: "switch", label: "Hide" },
				{
					type: "field",
					name: "secret",
					input: "text",
					label: "Secret",
					required: true,
					hiddenIf: { left: "form.hide", op: "truthy" },
				},
			],
		};
		const { result } = renderRuntime(schema);

		act(() => {
			fireAction(result.current, submitAction, scopeWith({ hide: true }));
		});

		await waitFor(() => expect(callMock).toHaveBeenCalledTimes(1));
	});
});

describe("schema runtime text constraint validation", () => {
	const submitAction = { type: "submit", path: "/fixture/submit" } as const;
	type ConstrainedField = PluginSchemaFieldNode & {
		minLength?: number;
		maxLength?: number;
		pattern?: { source: string; flags: string };
	};
	const codeField: ConstrainedField = {
		type: "field",
		name: "code",
		input: "text",
		label: "Code",
		required: true,
		minLength: 4,
		maxLength: 8,
		pattern: { source: "^[a-z]+$", flags: "" },
	};
	const constrained: PluginUiSchemaSurface = { body: [codeField] };

	test("blocks submit until length and pattern guidance pass", () => {
		const { result } = renderRuntime(constrained);

		act(() => result.current.setField("code", "ab"));
		act(() => {
			fireAction(result.current, submitAction, result.current.scope);
		});
		expect(callMock).not.toHaveBeenCalled();
		expect(result.current.fieldErrors.code).toContain("4");

		act(() => result.current.setField("code", "ABCd"));
		expect(result.current.fieldErrors.code).toContain("expected format");

		act(() => result.current.setField("code", "abcdefghi"));
		expect(result.current.fieldErrors.code).toContain("8");

		act(() => {
			fireAction(result.current, submitAction, result.current.scope);
		});
		expect(callMock).not.toHaveBeenCalled();

		act(() => result.current.setField("code", "abcd"));
		act(() => {
			fireAction(result.current, submitAction, result.current.scope);
		});
		expect(callMock).toHaveBeenCalledTimes(1);
	});
});

/** A plugin call held open until the test releases it — the in-flight window. */
function gateCall() {
	let release!: (value: undefined) => void;
	let fail!: (error: unknown) => void;
	const gate = new Promise<undefined>((resolve, reject) => {
		release = resolve;
		fail = reject;
	});
	callMock.mockImplementation(() => gate);

	return { release: () => release(undefined), fail };
}

describe("schema runtime request actions wait for the mutation", () => {
	const callAction = { type: "call", path: "/fixture/call" } as const;

	test("runAction(call) returns a promise that settles only with the plugin call, with actionPending up in flight", async () => {
		const gate = gateCall();
		const { result } = renderRuntime();
		let settled = false;

		act(() => {
			const flight = result.current.runAction(callAction, SCOPE);
			expect(flight).toBeInstanceOf(Promise);
			detach(async () => {
				await flight;
				settled = true;
			});
		});
		expect(callMock).toHaveBeenCalledTimes(1);
		expect(result.current.actionPending).toBe(true);

		await act(async () => {
			await Promise.resolve();
		});
		expect(settled).toBe(false);

		await act(async () => {
			gate.release();
			await Promise.resolve();
		});
		await waitFor(() => expect(settled).toBe(true));
		expect(result.current.actionPending).toBe(false);
	});

	test("a second submit/call/delete in flight does not call the plugin again, and the guard frees after settle", async () => {
		const gate = gateCall();
		const { result } = renderRuntime(VALIDATION_SCHEMA);

		act(() => {
			fireAction(result.current, callAction, SCOPE);
			fireAction(result.current, callAction, SCOPE);
			fireAction(result.current, { type: "delete", path: "/fixture/item/1" }, SCOPE);
			fireAction(result.current, { type: "submit", path: "/fixture/submit" }, scopeWith({ title: "x", count: 5, mode: "a" }));
		});

		expect(callMock).toHaveBeenCalledTimes(1);
		expect(result.current.actionPending).toBe(true);

		await act(async () => {
			gate.release();
			await Promise.resolve();
		});
		await waitFor(() => expect(result.current.actionPending).toBe(false));

		act(() => {
			fireAction(result.current, callAction, SCOPE);
		});
		expect(callMock).toHaveBeenCalledTimes(2);
	});

	test("a failed request toasts once, resolves (never rejects) and frees the guard", async () => {
		const errorSpy = spyOn(toast, "error").mockImplementation(() => undefined);
		const gate = gateCall();
		const { result } = renderRuntime();
		let settled = false;
		let rejected = false;

		try {
			act(() => {
				detach(async () => {
					try {
						await result.current.runAction(callAction, SCOPE);
						settled = true;
					} catch {
						rejected = true;
					}
				});
			});
			expect(result.current.actionPending).toBe(true);

			await act(async () => {
				gate.fail(new Error("boom"));
				await Promise.resolve();
			});

			await waitFor(() => expect(settled).toBe(true));
			expect(rejected).toBe(false);
			expect(errorSpy).toHaveBeenCalledTimes(1);
			expect(result.current.actionPending).toBe(false);

			callMock.mockImplementation(() => Promise.resolve(undefined));
			act(() => {
				fireAction(result.current, callAction, SCOPE);
			});
			await waitFor(() => expect(callMock).toHaveBeenCalledTimes(2));
		} finally {
			errorSpy.mockRestore();
		}
	});
});

describe("schema runtime source queries", () => {
	test("two surfaces reading the same source share one request", async () => {
		const client = createTestClient();
		callMock.mockImplementation((_pluginId, path) => Promise.resolve({ path }));

		const first = renderRuntime({ body: [], data: { alpha: { path: "/fixture/shared" } } }, client);
		const second = renderRuntime({ body: [], data: { beta: { path: "/fixture/shared" } } }, client);

		await waitFor(() => {
			expect(first.result.current.scope.data.alpha).toEqual({ path: "/fixture/shared" });
			expect(second.result.current.scope.data.beta).toEqual({ path: "/fixture/shared" });
		});
		expect(callsTo("/fixture/shared")).toBe(1);
	});

	test("a mutation invalidates only the declared source paths", async () => {
		const client = createTestClient();
		const counts = new Map<string, number>();
		callMock.mockImplementation((_pluginId, path) => {
			const seq = (counts.get(path) ?? 0) + 1;
			counts.set(path, seq);

			return Promise.resolve({ path, seq });
		});
		const schema: PluginUiSchemaSurface = {
			body: [],
			data: { one: { path: "/fixture/one" }, two: { path: "/fixture/two" } },
		};
		const { result } = renderRuntime(schema, client);

		await waitFor(() => expect(result.current.dataLoading).toBe(false));
		callMock.mockClear();

		act(() => {
			fireAction(result.current, { type: "call", path: "/fixture/mutate", refresh: ["one"] }, result.current.scope);
		});

		await waitFor(() => expect(result.current.scope.data.one).toEqual({ path: "/fixture/one", seq: 2 }));
		expect(result.current.scope.data.two).toEqual({ path: "/fixture/two", seq: 1 });
		expect(callsTo("/fixture/one")).toBe(1);
		expect(callsTo("/fixture/two")).toBe(0);
		expect(callsTo("/fixture/mutate")).toBe(1);
	});

	test("a mutation naming sibling sources refreshes the sibling surface", async () => {
		const client = createTestClient();
		const counts = new Map<string, number>();
		callMock.mockImplementation((_pluginId, path) => {
			const seq = (counts.get(path) ?? 0) + 1;
			counts.set(path, seq);

			return Promise.resolve({ path, seq });
		});
		const detail = renderRuntime({ body: [], data: { report: { path: "/fixture/report" } } }, client);
		const list = renderRuntime({ body: [], data: { items: { path: "/fixture/items" }, summary: { path: "/fixture/summary" } } }, client);

		await waitFor(() => expect(list.result.current.dataLoading).toBe(false));
		callMock.mockClear();

		act(() => {
			fireAction(
				detail.result.current,
				{ type: "call", path: "/fixture/mutate", refresh: ["items", "summary"] },
				detail.result.current.scope,
			);
		});

		await waitFor(() => {
			expect(list.result.current.scope.data.items).toEqual({ path: "/fixture/items", seq: 2 });
			expect(list.result.current.scope.data.summary).toEqual({ path: "/fixture/summary", seq: 2 });
		});
	});

	test("a mutation whose refresh re-resolves the query still invalidates the sibling on the old variant", async () => {
		const client = createTestClient();
		const counts = new Map<string, number>();
		callMock.mockImplementation((_pluginId, path) => {
			const seq = (counts.get(path) ?? 0) + 1;
			counts.set(path, seq);

			return Promise.resolve({ path, seq });
		});
		const origin = renderRuntime(
			{
				body: [{ type: "field", name: "status", input: "text", label: "Status", default: "all" }],
				data: { items: { path: "/fixture/items", query: { status: "{{form.status}}" } } },
			},
			client,
		);
		const sibling = renderRuntime({ body: [], data: { things: { path: "/fixture/items", query: { status: "all" } } } }, client);

		await waitFor(() => expect(sibling.result.current.scope.data.things).toEqual({ path: "/fixture/items", seq: 1 }));
		act(() => origin.result.current.setField("status", "open"));
		callMock.mockClear();

		act(() => {
			fireAction(origin.result.current, { type: "call", path: "/fixture/mutate", refresh: ["items"] }, origin.result.current.scope);
		});

		// The origin surface moves to the `open` variant while the sibling stays
		// on `all`; the named path invalidation refetches the sibling's variant.
		await waitFor(() => {
			expect((origin.result.current.scope.data.items as { seq: number }).seq).toBeGreaterThan(1);
			expect((sibling.result.current.scope.data.things as { seq: number }).seq).toBeGreaterThan(1);
		});
		expect(callsTo("/fixture/items")).toBeGreaterThanOrEqual(2);
		expect(callsTo("/fixture/mutate")).toBe(1);
	});

	test("reopening a surface reuses the cached source within staleTime", async () => {
		const client = createTestClient();
		callMock.mockImplementation((_pluginId, path) => Promise.resolve({ path }));
		const schema: PluginUiSchemaSurface = { body: [], data: { item: { path: "/fixture/item" } } };

		const first = renderRuntime(schema, client);
		await waitFor(() => expect(first.result.current.scope.data.item).toEqual({ path: "/fixture/item" }));
		first.unmount();

		const second = renderRuntime(schema, client);
		await waitFor(() => expect(second.result.current.scope.data.item).toEqual({ path: "/fixture/item" }));
		expect(callsTo("/fixture/item")).toBe(1);
	});

	test("editing a form field does not refetch; the refresh action re-resolves the query", async () => {
		callMock.mockImplementation((_pluginId, _path, options) => Promise.resolve({ options }));
		const schema: PluginUiSchemaSurface = {
			body: [{ type: "field", name: "status", input: "text", label: "Status", default: "all" }],
			data: { items: { path: "/fixture/items", query: { status: "{{form.status}}" } } },
		};
		const { result } = renderRuntime(schema);

		await waitFor(() => expect(result.current.scope.data.items).toEqual({ options: { query: { status: "all" } } }));

		act(() => result.current.setField("status", "open"));
		await act(async () => {
			await Promise.resolve();
		});
		expect(callsTo("/fixture/items")).toBe(1);

		act(() => {
			fireAction(result.current, { type: "refresh", sources: ["items"] }, result.current.scope);
		});
		await waitFor(() => expect(callsTo("/fixture/items")).toBe(2));
		expect(callMock.mock.calls.at(-1)?.[2]).toEqual({ query: { status: "open" } });
	});

	test("a failed source load surfaces its message once and stops loading", async () => {
		callMock.mockImplementation(() => Promise.reject(new Error("boom")));
		const { result } = renderRuntime({ body: [], data: { items: { path: "/fixture/items" } } });

		await waitFor(() => expect(result.current.dataErrors.items).toBeTruthy());
		expect(result.current.dataLoading).toBe(false);
		expect(callsTo("/fixture/items")).toBe(1);
	});
});
