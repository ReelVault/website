import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * The mute settings must offer every type the profile has ever received. The
 * server's distinct-types read returns the full sorted set in one request;
 * deduping the newest page in the browser loses any type whose last
 * notification scrolled out of that page.
 */

beforeAll(() => ensureDom());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

let getPageCalls = 0;
let getTypesCalls = 0;

await mockClientResource({
	notifications: {
		getPage: () => {
			getPageCalls += 1;

			return Promise.resolve({
				page: 1,
				limit: 100,
				total: 100,
				totalPages: 1,
				hasMore: false,
				data: Array.from({ length: 100 }, () => ({ type: "type-a" })),
			});
		},
		getTypes: () => {
			getTypesCalls += 1;

			return Promise.resolve({ types: ["type-a", "type-b"] });
		},
	},
});

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { useReceivedNotificationTypes } = await import("@/client/hooks/use-notifications");

afterEach(() => {
	cleanup();
	getPageCalls = 0;
	getTypesCalls = 0;
});

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }, children);
}

describe("received notification types", () => {
	test("come from the server's distinct-types read, not from deduping the newest page", async () => {
		const { result } = renderHook(() => useReceivedNotificationTypes(), { wrapper });

		await waitFor(() => expect(result.current.types).toEqual(["type-a", "type-b"]));
		expect(result.current.isLoading).toBe(false);
		expect(result.current.isError).toBe(false);
		expect(result.current.error).toBeNull();
		expect(typeof result.current.refetch).toBe("function");
		expect(getTypesCalls).toBe(1);
		expect(getPageCalls).toBe(0);
	});
});
