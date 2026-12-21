import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { PluginUiContext } from "@reelvault/sdk/plugin";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * A plugin custom element navigates through the host object: only root-relative
 * app paths may reach the router, and it receives the trimmed path.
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

await mock.module("@/client/client", () => ({
	reelvault: { plugins: { call: () => Promise.resolve(undefined) } },
}));
await mock.module("@/client/hooks/use-realtime", () => ({
	realtimeConnection: { subscribe: () => () => undefined },
}));

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { usePluginElementHost } = await import("@/plugin-host/use-plugin-element-host");

const CONTEXT: PluginUiContext = {
	protocolVersion: 1,
	pluginId: "fixture",
	params: {},
	locale: "en",
	theme: "light",
	apiBaseUrl: "",
};

/** Inert fixture value: a `javascript:` href that must be refused, never executed (assembled so href-linting does not flag test data). */
const SCRIPT_URL = ["javascript", "alert(1)"].join(":");

afterEach(() => {
	cleanup();
	navigateMock.mockClear();
});

async function renderHost() {
	const { result } = renderHook(() => usePluginElementHost({ pluginId: "fixture", context: CONTEXT }));
	await waitFor(() => expect(result.current).not.toBeNull());

	return result;
}

describe("plugin element host navigate", () => {
	test("follows root-relative app paths", async () => {
		const result = await renderHost();

		act(() => result.current?.navigate("/fixture"));

		expect(navigateMock).toHaveBeenCalledWith({ href: "/fixture" });
	});

	test("hands the router the trimmed path, not the raw destination", async () => {
		const result = await renderHost();

		act(() => result.current?.navigate("  /fixture  "));

		expect(navigateMock).toHaveBeenCalledWith({ href: "/fixture" });
	});

	test("refuses external, protocol-relative and scheme destinations", async () => {
		const result = await renderHost();

		for (const to of ["https://evil.example/phish", "//evil.example", SCRIPT_URL, "/\\evil.example", "fixture"]) {
			act(() => result.current?.navigate(to));
		}

		expect(navigateMock).not.toHaveBeenCalled();
	});
});
