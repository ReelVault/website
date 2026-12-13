import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { PluginUiContext, PluginUiSchemaSurface } from "@reelvault/sdk/plugin";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import type { SchemaScope } from "./binding";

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

const callMock = mock((_pluginId: string, _path: string, _options?: unknown) => Promise.resolve(undefined));

await mock.module("@/client/client", () => ({
	reelvault: { plugins: { call: callMock } },
}));

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");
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
});

function renderRuntime(schema: PluginUiSchemaSurface = SCHEMA) {
	return renderHook(() => useSchemaRuntime("fixture", schema, CONTEXT, undefined));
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

		act(() => result.current.runAction({ type: "navigate", to: "/fixture" }, SCOPE));

		expect(navigateMock).toHaveBeenCalledWith({ href: "/fixture" });
	});

	test("hands the router the trimmed path, not the raw destination", () => {
		const { result } = renderRuntime();

		act(() => result.current.runAction({ type: "navigate", to: "  /fixture  " }, SCOPE));

		expect(navigateMock).toHaveBeenCalledWith({ href: "/fixture" });
	});

	test("refuses external, protocol-relative and scheme destinations", () => {
		const { result } = renderRuntime();

		for (const to of ["https://evil.example/phish", "//evil.example", SCRIPT_URL, "/\\evil.example", "fixture"]) {
			act(() => result.current.runAction({ type: "navigate", to }, SCOPE));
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
			result.current.runAction(submitAction, scopeWith({ title: "  ", count: 5, mode: "a" }));
		});

		expect(callMock).not.toHaveBeenCalled();
		expect(result.current.dataErrors.validation).toContain("Title");
	});

	test("blocks submit when a required number is outside its declared range", () => {
		const { result } = renderRuntime(VALIDATION_SCHEMA);

		act(() => {
			result.current.runAction(submitAction, scopeWith({ title: "x", count: 99, mode: "a" }));
		});

		expect(callMock).not.toHaveBeenCalled();
		expect(result.current.dataErrors.validation).toContain("Count");
	});

	test("sends the submit once required fields are valid; a switch always has a value", async () => {
		const { result } = renderRuntime(VALIDATION_SCHEMA);

		act(() => {
			result.current.runAction(submitAction, scopeWith({ title: "x", count: 5, mode: "a" }));
		});

		await waitFor(() => expect(callMock).toHaveBeenCalledTimes(1));
		expect(result.current.dataErrors.validation ?? "").toBe("");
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
			result.current.runAction(submitAction, scopeWith({ hide: true }));
		});

		await waitFor(() => expect(callMock).toHaveBeenCalledTimes(1));
	});
});
