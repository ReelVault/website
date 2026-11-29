import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { episodeKeys } from "@/client/utils/query-keys";
import { withOverrides } from "./ui/client-mock";
import { ensureDom, unregisterDom } from "./ui/register-dom";

/** Neighbors are fetched from the server at the episode's season boundary; the client does not derive them. */

beforeAll(() => ensureDom());
afterAll(() => unregisterDom());

const calls: Array<[string, string]> = [];
const realClient = await import("@/client/client");

await mock.module("@/client/client", () => ({
	...realClient,
	reelvault: withOverrides(realClient.reelvault, {
		metadata: withOverrides(realClient.reelvault.metadata, {
			getEpisodeNeighbors: (metadataId: string, episodeId: string) => {
				calls.push([metadataId, episodeId]);

				return Promise.resolve({
					metadataId,
					episodeId,
					previous: null,
					next: {
						episodeId: "s2e1",
						mediaFileId: "file-s2e1",
						title: "A New Season",
						seasonNumber: 2,
						episodeNumber: 1,
						available: true,
						resumePositionSeconds: 30,
					},
				});
			},
		}),
	}),
}));

const { renderHook, waitFor } = await import("@testing-library/react");
const { useEpisodeNeighbors } = await import("@/client/hooks/use-episode-navigation");

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}

describe("episode neighbors", () => {
	test("keys separate the metadata, episode and server order", () => {
		expect(episodeKeys.neighbors("show-1", "s1e6")).toEqual(["episodes", "neighbors", "show-1", "s1e6"]);
		expect(episodeKeys.neighborsAll("show-1")).toEqual(["episodes", "neighbors", "show-1"]);
	});

	test("asks the server for the neighbors of the playing episode at a season boundary", async () => {
		const { result } = renderHook(() => useEpisodeNeighbors("show-1", "s1e6"), { wrapper });

		await waitFor(() => expect(result.current.data).toBeDefined());

		expect(calls).toEqual([["show-1", "s1e6"]]);
		expect(result.current.data?.previous).toBeNull();
		expect(result.current.data?.next).toMatchObject({ episodeId: "s2e1", seasonNumber: 2, episodeNumber: 1, resumePositionSeconds: 30 });
	});

	test("does not call the endpoint without an episode id", () => {
		calls.length = 0;
		renderHook(() => useEpisodeNeighbors("show-1", null), { wrapper });

		expect(calls).toEqual([]);
	});
});
