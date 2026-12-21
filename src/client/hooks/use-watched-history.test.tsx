import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

const historyCalls: Array<Record<string, unknown>> = [];

ensureDom();

await mock.module("@/client/client", () => ({
	reelvault: {
		me: {
			listWatchedHistory: (query: Record<string, unknown>) => {
				historyCalls.push(query);

				return Promise.resolve(
					query.cursor === undefined
						? { data: [{ id: "h-1" }, { id: "h-2" }], total: 3, nextCursor: "cursor-after-h-2" }
						: { data: [{ id: "h-3" }], total: 3 },
				);
			},
			clearWatchedHistory: () => Promise.resolve(),
		},
	},
}));

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { useWatchedHistory } = await import("@/client/hooks/use-watched-history");

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
	historyCalls.length = 0;
});

afterEach(() => cleanup());
registerDomSuite(() => mock.restore());

describe("watched history paging", () => {
	test("follows the cursor of each page and reports the server total", async () => {
		const view = renderHook(() => useWatchedHistory(), { wrapper });

		await waitFor(() => expect(view.result.current.history.map((item) => item.id)).toEqual(["h-1", "h-2"]));
		expect(view.result.current.total).toBe(3);
		expect(view.result.current.hasNextPage).toBe(true);

		await act(async () => {
			await view.result.current.fetchNextPage();
		});

		await waitFor(() => expect(view.result.current.history.map((item) => item.id)).toEqual(["h-1", "h-2", "h-3"]));
		expect(view.result.current.total).toBe(3);
		expect(view.result.current.hasNextPage).toBe(false);
		expect(historyCalls[0]).toMatchObject({ limit: 100 });
		expect(historyCalls[0]?.cursor).toBeUndefined();
		expect(historyCalls[1]).toMatchObject({ limit: 100, cursor: "cursor-after-h-2" });
	});
});
