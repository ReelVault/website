import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The season and episode selectors take their accessible name from the visible field labels. */

ensureDom();
overwriteGetLocale(() => "en");

await mock.module("@/client/hooks/use-seasons", () => ({
	useSeasons: () => ({ data: { data: [{ id: "season-1", seasonNumber: 1 }] } }),
}));

await mock.module("@/client/hooks/use-episodes", () => ({
	useEpisodes: () => ({ data: { data: [{ id: "episode-1", episodeNumber: 2, title: "Pilot" }] } }),
}));

const { cleanup, render } = await import("@testing-library/react");
const { ReassignTvSelectors } = await import("./reassign-tv-selectors");

afterEach(cleanup);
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
});
