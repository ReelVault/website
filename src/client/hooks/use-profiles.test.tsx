import { afterAll, afterEach, describe, expect, test } from "bun:test";
import type { SwitchProfileResponse } from "@reelvault/sdk";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { episodeKeys, mePlaybackKeys, profileKeys, searchKeys, titleHistoryKeys } from "@/client/utils/query-keys";
import { buildSearchRequest } from "@/client/utils/search-request";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * A profile switch must not leave the previous profile's viewing data in the
 * shared cache: title history, `/me` series progress/up-next and universal
 * search results are all keyed by profile-agnostic roots and are evaluated
 * server-side against the active profile, so a surviving entry would be
 * served — fresh within its staleTime — to the next profile.
 */

ensureDom();

const { act, cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { reelvault } = await import("@/client/client");
const { useSwitchProfile } = await import("@/client/hooks/use-profiles");

const switchCalls: Array<{ profileId: string; pin?: string }> = [];
const originalSwitch = reelvault.profiles.switch.bind(reelvault.profiles);

reelvault.profiles.switch = (body: { profileId: string; pin?: string }) => {
	switchCalls.push(body);
	const resolved: SwitchProfileResponse = { success: true };

	return Promise.resolve(resolved);
};

afterEach(() => {
	cleanup();
	switchCalls.length = 0;
});

afterAll(() => {
	reelvault.profiles.switch = originalSwitch;
});
registerDomSuite();

describe("profile switch cache purge", () => {
	test("drops title history, episode progress/up-next and search entries of the previous profile", async () => {
		const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
		const searchRequest = buildSearchRequest("matrix", undefined, 1);

		client.setQueryData(titleHistoryKeys.forTitle("title-1"), { pages: [{ page: 1 }], pageParams: [1] });
		client.setQueryData(episodeKeys.seriesProgress("series-1"), { completedEpisodes: 3 });
		client.setQueryData(episodeKeys.upNext("series-1", 10), { data: [{ id: "ep-1" }] });
		client.setQueryData(searchKeys.universal(searchRequest), { data: [{ id: "title-1" }] });
		client.setQueryData(mePlaybackKeys.titleStates(), { "title-1": { inDefaultList: false, status: "watched", progressPercent: null } });
		// Keyed by profile id on purpose: another profile's entry must survive.
		client.setQueryData(profileKeys.preferences("p1"), { language: "en" });

		function wrapper({ children }: { children: ReactNode }) {
			return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
		}

		const { result } = renderHook(() => useSwitchProfile(), { wrapper });

		await act(async () => {
			await result.current.mutateAsync({ profileId: "p2" });
		});
		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(switchCalls).toEqual([{ profileId: "p2", pin: undefined }]);
		expect(client.getQueryData(titleHistoryKeys.forTitle("title-1"))).toBeUndefined();
		expect(client.getQueryData(episodeKeys.seriesProgress("series-1"))).toBeUndefined();
		expect(client.getQueryData(episodeKeys.upNext("series-1", 10))).toBeUndefined();
		expect(client.getQueryData(searchKeys.universal(searchRequest))).toBeUndefined();
		expect(client.getQueryData(mePlaybackKeys.titleStates())).toBeUndefined();
		expect(client.getQueryData(profileKeys.preferences("p1"))).toEqual({ language: "en" });
	});
});
