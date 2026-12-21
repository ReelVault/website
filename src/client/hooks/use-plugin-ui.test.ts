import { afterAll, afterEach, beforeAll, describe, expect, mock, spyOn, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { pluginKeys, viewerKeys } from "@/client/utils/query-keys";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** A plugin enabled/disabled live also changes navigation and permissions, so the viewer slices refresh with the manifest. */

beforeAll(() => ensureDom());

const callbacks = new Map<string, () => void>();

const realtime = await import("@/client/hooks/use-realtime");
await mock.module("@/client/hooks/use-realtime", () => ({
	...realtime,
	useRealtimeEvent: (eventType: string, callback: () => void) => {
		callbacks.set(eventType, callback);
	},
}));

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { getPluginUiFileUrl, usePluginManifestRealtimeSync } = await import("@/client/hooks/use-plugin-ui");

const ENV_KEY = "VITE_REELVAULT_API_URL";
const originalEnv: string | undefined = Reflect.get(import.meta.env, ENV_KEY);

function setApiEnv(value: string | undefined): void {
	if (value === undefined) Reflect.deleteProperty(import.meta.env, ENV_KEY);
	else Reflect.set(import.meta.env, ENV_KEY, value);
}

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: queryClient }, children);
}

afterEach(() => {
	cleanup();
	callbacks.clear();
	setApiEnv(originalEnv);
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("getPluginUiFileUrl", () => {
	test("builds the SDK asset path on the API base without a trailing slash", () => {
		setApiEnv("https://tv.example/api");

		expect(getPluginUiFileUrl("org.example.seasons", "assets/hat.svg")).toBe(
			"https://tv.example/api/v1/plugins/ui/org.example.seasons/assets/hat.svg",
		);
	});

	test("builds the same URL when the API base has a trailing slash", () => {
		setApiEnv("https://tv.example/api/");

		expect(getPluginUiFileUrl("org.example.seasons", "assets/hat.svg")).toBe(
			"https://tv.example/api/v1/plugins/ui/org.example.seasons/assets/hat.svg",
		);
	});

	test("accepts the package-relative leading ./ used by manifest entries and decorations", () => {
		setApiEnv("https://tv.example/api");

		expect(getPluginUiFileUrl("org.example.seasons", "./dist/ui/index.js")).toBe(
			"https://tv.example/api/v1/plugins/ui/org.example.seasons/dist/ui/index.js",
		);
	});

	test.each(["../secret.js", "a/../../secret.js", "%2e%2e/secret.js", "%2fsecret.js", ""])(
		"refuses the unsafe manifest path %j instead of throwing",
		(path) => {
			setApiEnv("https://tv.example/api");

			expect(getPluginUiFileUrl("org.example.seasons", path)).toBeUndefined();
		},
	);
});

describe("plugin manifest realtime sync", () => {
	test("a plugin enable event refreshes the manifest, the list and the viewer slices", async () => {
		queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const invalidations = spyOn(queryClient, "invalidateQueries");

		renderHook(() => usePluginManifestRealtimeSync(), { wrapper });

		act(() => callbacks.get("plugin:enabled")?.());

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: pluginKeys.uiManifest() }));
		expect(invalidations).toHaveBeenCalledWith({ queryKey: pluginKeys.list() });
		expect(invalidations).toHaveBeenCalledWith({ queryKey: viewerKeys.permissions() });
		expect(invalidations).toHaveBeenCalledWith({ queryKey: viewerKeys.navigation() });
	});

	test("a plugin disable event refreshes the same keys", async () => {
		queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const invalidations = spyOn(queryClient, "invalidateQueries");

		renderHook(() => usePluginManifestRealtimeSync(), { wrapper });

		act(() => callbacks.get("plugin:disabled")?.());

		await waitFor(() => expect(invalidations).toHaveBeenCalledWith({ queryKey: viewerKeys.permissions() }));
		expect(invalidations).toHaveBeenCalledWith({ queryKey: viewerKeys.navigation() });
	});
});
