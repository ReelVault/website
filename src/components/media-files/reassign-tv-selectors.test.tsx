import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The season and episode selectors take their accessible name from the visible field labels. */

ensureDom();
overwriteGetLocale(() => "en");

let seasonsFailed = false;
let seasonsRefetchCalls = 0;
let episodesFailed = false;
let episodesRefetchCalls = 0;

await mock.module("@/client/hooks/use-seasons", () => ({
	useSeasons: () =>
		seasonsFailed
			? {
					data: undefined,
					isPending: false,
					isError: true,
					error: new Error("offline"),
					refetch: () => {
						seasonsRefetchCalls++;

						return Promise.resolve();
					},
				}
			: {
					data: { data: [{ id: "season-1", seasonNumber: 1 }] },
					isPending: false,
					isError: false,
					error: null,
					refetch: () => Promise.resolve(),
				},
}));

await mock.module("@/client/hooks/use-episodes", () => ({
	useEpisodes: () =>
		episodesFailed
			? {
					data: undefined,
					isPending: false,
					isError: true,
					error: new Error("offline"),
					refetch: () => {
						episodesRefetchCalls++;

						return Promise.resolve();
					},
				}
			: {
					data: { data: [{ id: "episode-1", episodeNumber: 2, title: "Pilot" }] },
					isPending: false,
					isError: false,
					error: null,
					refetch: () => Promise.resolve(),
				},
}));

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { ReassignTvSelectors } = await import("./reassign-tv-selectors");

afterEach(() => {
	seasonsFailed = false;
	seasonsRefetchCalls = 0;
	episodesFailed = false;
	episodesRefetchCalls = 0;
	cleanup();
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("reassign TV selectors", () => {
	test("the season and episode selects are named by their visible labels", () => {
		const view = render(
			<ReassignTvSelectors
				metadataId="meta-1"
				selectedSeasonId="season-1"
				onSeasonChange={() => undefined}
				selectedEpisodeId="episode-1"
				onEpisodeChange={() => undefined}
			/>,
		);

		expect(view.getByRole("combobox", { name: "Select season" })).toBeTruthy();
		expect(view.getByRole("combobox", { name: "Select episode" })).toBeTruthy();
	});

	test("a failed seasons read shows an error with a retry instead of an active empty select", async () => {
		seasonsFailed = true;

		const view = render(
			<ReassignTvSelectors
				metadataId="meta-1"
				selectedSeasonId={null}
				onSeasonChange={() => undefined}
				selectedEpisodeId={null}
				onEpisodeChange={() => undefined}
			/>,
		);

		expect(view.getByText("Could not fetch results. Try again.")).toBeTruthy();
		const seasonSelect = view.getByRole("combobox", { name: "Select season" }) as HTMLButtonElement;
		expect(
			seasonSelect.disabled || seasonSelect.getAttribute("data-disabled") !== null || seasonSelect.getAttribute("aria-disabled") === "true",
		).toBe(true);

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(seasonsRefetchCalls).toBe(1));
	});

	test("a failed episodes read shows an error with a retry", async () => {
		episodesFailed = true;

		const view = render(
			<ReassignTvSelectors
				metadataId="meta-1"
				selectedSeasonId="season-1"
				onSeasonChange={() => undefined}
				selectedEpisodeId={null}
				onEpisodeChange={() => undefined}
			/>,
		);

		expect(view.getByText("Could not fetch results. Try again.")).toBeTruthy();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(episodesRefetchCalls).toBe(1));
	});
});
