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

await mock.module("@/client/client", () => ({
	reelvault: { plugins: { call: () => Promise.resolve(undefined) } },
}));

const { act, cleanup, renderHook } = await import("@testing-library/react");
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
});

function renderRuntime() {
	return renderHook(() => useSchemaRuntime("fixture", SCHEMA, CONTEXT, undefined));
}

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
