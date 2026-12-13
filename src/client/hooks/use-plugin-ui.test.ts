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
const { usePluginManifestRealtimeSync } = await import("@/client/hooks/use-plugin-ui");

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: queryClient }, children);
}

afterEach(() => {
	cleanup();
	callbacks.clear();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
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
		expect(invalidations).toHaveBeenCalledWith({ queryKey: viewerKeys.viewer() });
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
