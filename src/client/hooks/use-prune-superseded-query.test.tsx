import { afterAll, afterEach, beforeAll, describe, expect, mock, spyOn, test } from "bun:test";

import { QueryClient, QueryClientProvider, type QueryKey } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { ensureDom, registerDomSuite, unregisterDom } from "@/test-utils/register-dom";

/**
 * The two-entry window is an LRU: revisiting a combination makes it the most
 * recent entry, so the next new combination drops the other one — not the
 * combination the user just returned to.
 */

beforeAll(() => ensureDom());
afterAll(() => unregisterDom());

const { cleanup, renderHook } = await import("@testing-library/react");
const { usePruneSupersededQuery } = await import("@/client/hooks/use-prune-superseded-query");

afterEach(() => cleanup());
registerDomSuite(() => mock.restore());

function setup() {
	const queryClient = new QueryClient();
	const removed: unknown[] = [];
	spyOn(queryClient, "removeQueries").mockImplementation((filters) => {
		removed.push(filters);
	});

	const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
	const view = renderHook((key: QueryKey) => usePruneSupersededQuery(key), {
		wrapper,
		initialProps: ["a"] as QueryKey,
	});

	return { ...view, removed };
}

describe("usePruneSupersededQuery", () => {
	test("revisiting a key refreshes its recency, so the next new key drops the other entry", () => {
		const { rerender, removed } = setup();

		rerender(["b"]);
		rerender(["a"]);
		rerender(["c"]);

		expect(removed).toEqual([{ queryKey: ["b"], exact: true }]);
	});

	test("a third distinct key drops the oldest entry", () => {
		const { rerender, removed } = setup();

		rerender(["b"]);
		rerender(["c"]);

		expect(removed).toEqual([{ queryKey: ["a"], exact: true }]);
	});
});
