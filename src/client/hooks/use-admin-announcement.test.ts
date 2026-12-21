import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { adminKeys } from "@/client/utils/query-keys";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * The admin announcement form must not cache forever: with a finite staleTime
 * an edit made outside this form reaches it on remount. (With
 * `staleTime: Infinity` the remount below would serve the cached copy and the
 * second read would never happen.)
 */
beforeAll(() => ensureDom());

let getAnnouncementCalls = 0;

await mockClientResource({
	admin: {
		settings: {
			getAnnouncement: () => {
				getAnnouncementCalls += 1;

				return Promise.resolve({
					id: "announcement-1",
					title: "Banner",
					message: `banner v${getAnnouncementCalls}`,
					level: "info",
					active: true,
					updatedAt: "2026-01-01T00:00:00Z",
				});
			},
			updateAnnouncement: () => Promise.resolve({}),
			deleteAnnouncement: () => Promise.resolve({}),
		},
	},
});

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { useAdminAnnouncement } = await import("@/client/hooks/use-admin-announcement");

afterAll(async () => {
	await act(async () => {
		// Flush pending scheduler work before the DOM globals are removed.
	});
	mock.restore();
	unregisterDom();
});

afterEach(() => {
	cleanup();
	getAnnouncementCalls = 0;
});

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client }, children);
}

describe("admin announcement freshness", () => {
	test("a remount after the staleTime refetches instead of serving the cached banner", async () => {
		const wrapper = Wrapper;

		const first = renderHook(() => useAdminAnnouncement(), { wrapper });
		await waitFor(() => expect(first.result.current.announcement).not.toBeNull());
		expect(getAnnouncementCalls).toBe(1);
		first.unmount();

		// Age the cached entry past the staleTime, as waiting would.
		const cached = client.getQueryCache().find({ queryKey: adminKeys.announcement() });
		expect(cached).toBeDefined();
		if (!cached) return;
		cached.setState({ ...cached.state, dataUpdatedAt: Date.now() - 300_001 });

		const second = renderHook(() => useAdminAnnouncement(), { wrapper });
		await waitFor(() =>
			expect(second.result.current.announcement).toEqual({
				id: "announcement-1",
				title: "Banner",
				message: "banner v2",
				level: "info",
				active: true,
				updatedAt: "2026-01-01T00:00:00Z",
			}),
		);
		expect(getAnnouncementCalls).toBe(2);
	});
});
