import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { SeriesProgress } from "@reelvault/sdk/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { episodeKeys } from "@/client/utils/query-keys";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/** Neighbors are fetched from the server at the episode's season boundary; the client does not derive them. */

beforeAll(() => ensureDom());
afterAll(() => unregisterDom());
overwriteGetLocale(() => "en");

const calls: Array<[string, string]> = [];
const progressCalls: string[] = [];
const response: SeriesProgress = {
	metadataId: "show-1",
	watched: 3,
	total: 12,
	percent: 25,
	nextEpisode: {
		episodeId: "e-4",
		mediaFileId: "file-4",
		title: "The Fourth",
		seasonNumber: 1,
		episodeNumber: 4,
		available: true,
		resumePositionSeconds: 45,
	},
	lastWatchedEpisode: {
		episodeId: "e-3",
		mediaFileId: "file-3",
		title: "The Third",
		seasonNumber: 1,
		episodeNumber: 3,
		available: true,
		resumePositionSeconds: null,
	},
};

await mockClientResource({
	metadata: {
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
		getProgress: (metadataId: string) => {
			progressCalls.push(metadataId);

			return Promise.resolve(response);
		},
	},
});

const { renderHook, waitFor } = await import("@testing-library/react");
const { useEpisodeNeighbors, useSeriesProgress } = await import("@/client/hooks/use-episode-navigation");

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

describe("series-progress", () => {
	describe("series progress data", () => {
		test("progress keys are per title under the episodes prefix", () => {
			expect(episodeKeys.seriesProgress("show-1")).toEqual(["episodes", "progress", "show-1"]);
		});

		test("asks the server for the series progress of the requested title", async () => {
			const { result } = renderHook(() => useSeriesProgress("show-1"), { wrapper });

			await waitFor(() => expect(result.current.data).toBeDefined());

			expect(progressCalls).toEqual(["show-1"]);
			expect(result.current.data).toEqual(response);
		});

		test("does not fetch progress without a title", () => {
			progressCalls.length = 0;
			renderHook(() => useSeriesProgress(""), { wrapper });

			expect(progressCalls).toEqual([]);
		});
	});
});
