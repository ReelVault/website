import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";
import type { SeriesProgress } from "@reelvault/sdk/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { episodeKeys } from "@/client/utils/query-keys";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { withOverrides } from "./ui/client-mock";
import { ensureDom, unregisterDom } from "./ui/register-dom";

beforeAll(() => ensureDom());
afterAll(() => unregisterDom());
overwriteGetLocale(() => "en");

const progressCalls: string[] = [];
const realClient = await import("@/client/client");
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

await mock.module("@/client/client", () => ({
	...realClient,
	reelvault: withOverrides(realClient.reelvault, {
		metadata: withOverrides(realClient.reelvault.metadata, {
			getProgress: (metadataId: string) => {
				progressCalls.push(metadataId);

				return Promise.resolve(response);
			},
		}),
	}),
}));

const { renderHook, waitFor } = await import("@testing-library/react");
const { useSeriesProgress } = await import("@/client/hooks/use-episode-navigation");

function wrapper({ children }: { children: ReactNode }) {
	return <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;
}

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
