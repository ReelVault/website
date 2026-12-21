import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The icon-only refresh button carries the localized Refresh name instead of announcing a bare "button". */

overwriteGetLocale(() => "en");
ensureDom();

const { cleanup, fireEvent, render } = await import("@testing-library/react");

const refetch = mock(() => Promise.resolve());
const purgeMutate = mock(() => undefined);

let statsState: { data: unknown; isPending: boolean; isError: boolean; error: Error | null } = {
	data: undefined,
	isPending: true,
	isError: false,
	error: null,
};

beforeAll(async () => {
	const cacheStatsHook = await import("@/client/hooks/use-admin-cache-stats");
	await mock.module("@/client/hooks/use-admin-cache-stats", () => ({
		...cacheStatsHook,
		useAdminCacheStats: () => ({ ...statsState, isFetching: false, refetch }),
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

	test("a failed poll keeps the cached stats without an error state", () => {
		statsState = {
			data: {
				disk: {
					transcodes: { bytes: 1024, files: 3 },
					images: { bytes: 2048, files: 5 },
					subtitles: { bytes: 0, files: 0 },
				},
				memory: [],
			},
			isPending: false,
			isError: true,
			error: new Error("boom"),
		};
		const view = render(<ResourceCacheStats />);

		expect(view.getByText("Transcoding (HLS)")).not.toBeNull();
		expect(view.queryByText("Could not fetch cache statistics")).toBeNull();

		statsState = { data: undefined, isPending: true, isError: false, error: null };
	});
});
