import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { discoveryKeys } from "@/client/utils/query-keys";
import { withOverrides } from "./ui/client-mock";
import { ensureDom, unregisterDom } from "./ui/register-dom";

/** The ranking is a server fact: the hook sends the window and the bounded limit, never reorders items. */

beforeAll(() => ensureDom());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

const calls: Array<{ window?: string; limit?: number; type?: string }> = [];
const realClient = await import("@/client/client");

await mock.module("@/client/client", () => ({
	...realClient,
	reelvault: withOverrides(realClient.reelvault, {
		discover: withOverrides(realClient.reelvault.discover, {
			getTop10: (query: { window?: string; limit?: number; type?: string }) => {
				calls.push(query);

				return Promise.resolve({ window: query.window ?? "week", since: "", generatedAt: "", items: [] });
			},
		}),
	}),
}));

const { renderHook, waitFor } = await import("@testing-library/react");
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
		expect(discoveryKeys.top10("week")).not.toEqual(discoveryKeys.view());
	});

	test("passes the window and bounded limit to the SDK ranking method", async () => {
		const { result } = renderHook(() => useTop10("month"), { wrapper });
		await waitFor(() => expect(result.current.data).toBeDefined());

		expect(calls).toEqual([{ window: "month", limit: TOP10_LIMIT }]);
	});
});
