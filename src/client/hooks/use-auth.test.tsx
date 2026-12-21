import { afterAll, describe, expect, spyOn, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { authKeys, pluginKeys, viewerKeys } from "@/client/utils/query-keys";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Any sign-in refreshes the session, the viewer slices and the session-gated
 * plugin UI manifest, so a signed-out 401 on the manifest cannot outlive the
 * new session.
 */

ensureDom();

const { cleanup, renderHook } = await import("@testing-library/react");
const { useInvalidateSession } = await import("@/client/hooks/use-auth");

afterAll(() => {
	unregisterDom();
});

describe("session invalidation", () => {
	test("a sign-in refreshes the session, viewer slices and plugin UI manifest", async () => {
		const queryClient = new QueryClient();
		const invalidations = spyOn(queryClient, "invalidateQueries");
		const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: queryClient }, children);

		const { result } = renderHook(() => useInvalidateSession(), { wrapper });
		await result.current();

		expect(invalidations).toHaveBeenCalledWith({ queryKey: authKeys.me() });
		expect(invalidations).toHaveBeenCalledWith({ queryKey: viewerKeys.all });
		expect(invalidations).toHaveBeenCalledWith({ queryKey: pluginKeys.uiManifest() });
		cleanup();
	});
});
