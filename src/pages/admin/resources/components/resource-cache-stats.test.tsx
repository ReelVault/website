import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The icon-only refresh button carries the localized Refresh name instead of announcing a bare "button". */

overwriteGetLocale(() => "en");
ensureDom();

const { cleanup, fireEvent, render } = await import("@testing-library/react");

const refetch = mock(() => Promise.resolve());
const purgeMutate = mock(() => undefined);

beforeAll(async () => {
	const cacheStatsHook = await import("@/client/hooks/use-admin-cache-stats");
	await mock.module("@/client/hooks/use-admin-cache-stats", () => ({
		...cacheStatsHook,
		useAdminCacheStats: () => ({ data: undefined, isPending: true, isError: false, error: null, isFetching: false, refetch }),
		usePurgeImageCache: () => ({ isPending: false, mutate: purgeMutate }),
	}));
});

const { ResourceCacheStats } = await import("@/pages/admin/resources/components/resource-cache-stats");

afterEach(() => {
	cleanup();
	refetch.mockClear();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("resource cache stats refresh", () => {
	test("the icon-only refresh button is named and refetches", () => {
		const view = render(<ResourceCacheStats />);

		const refresh = view.getByRole("button", { name: "Refresh" });
		fireEvent.click(refresh);

		expect(refetch).toHaveBeenCalledTimes(1);
	});
});
