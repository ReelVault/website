import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";

import { discoveryKeys } from "@/client/utils/query-keys";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/** The ranking is a server fact: the hook sends the window and the bounded limit, never reorders items. */

beforeAll(() => ensureDom());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const calls: Array<{ window?: string; limit?: number; fields?: string; include?: string[]; imageTypes?: string }> = [];

await mockClientResource({
	discover: {
		listTop10: (query: { window?: string; limit?: number; fields?: string; include?: string[]; imageTypes?: string }) => {
			calls.push(query);

			return Promise.resolve({ window: query.window ?? "week", since: "", generatedAt: "", items: [] });
		},
	},
});

const { renderHook, waitFor } = await import("@testing-library/react");
const { metadataCardFields } = await import("@/client/utils/fields");
const { isTop10Window, TOP10_LIMIT, useTop10 } = await import("@/client/hooks/use-top10");

function wrapper({ children }: { children: ReactNode }) {
	return createElement(QueryClientProvider, { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }, children);
}

describe("Top 10 server query", () => {
	test("accepts only the server's windows", () => {
		expect(isTop10Window("week")).toBe(true);
		expect(isTop10Window("month")).toBe(true);
		expect(isTop10Window("year")).toBe(false);
		expect(TOP10_LIMIT).toBe(10);
	});

	test("each window has its own key and never shares the discover view bucket", () => {
		expect(discoveryKeys.top10("week")).toEqual(["discover", "top10", "week"]);
		expect(discoveryKeys.top10("week")).not.toEqual(discoveryKeys.top10("month"));
		expect(discoveryKeys.top10("week")).not.toEqual(discoveryKeys.hero());
	});

	test("passes the window, bounded limit, card fields and rendered card includes", async () => {
		const { result } = renderHook(() => useTop10("month"), { wrapper });
		await waitFor(() => expect(result.current.data).toBeDefined());

		expect(calls).toEqual([
			{
				window: "month",
				limit: TOP10_LIMIT,
				fields: metadataCardFields,
				include: ["images", "rating", "state"],
				imageTypes: "poster",
			},
		]);
	});
});
