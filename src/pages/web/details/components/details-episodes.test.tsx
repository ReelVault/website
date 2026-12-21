import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/** Touch devices get the page's own scroll instead of a nested custom scroll area. */

ensureDom();
overwriteGetLocale(() => "en");

let coarsePointer = true;

await mock.module("@/hooks/use-media-query", () => ({ useMediaQuery: () => coarsePointer }));
await mock.module("@tanstack/react-router", () => ({ useNavigate: () => mock(() => Promise.resolve()) }));
await mock.module("@/client/hooks/use-episodes", () => ({
	useRefreshEpisode: () => ({ mutate: mock() }),
	useRefreshEpisodeImage: () => ({ mutate: mock() }),
}));
await mock.module("@/client/hooks/use-me-playback", () => ({
	usePlaybackMutations: () => ({
		resetProgress: mock(),
		isResetting: false,
		resettingMediaFileId: undefined,
		markAsWatched: mock(),
		isMarkingWatched: false,
		markingMediaFileId: undefined,
		unmarkWatched: mock(),
		isUnmarkingWatched: false,
		unmarkingMediaFileId: undefined,
		setWatchState: mock(),
		isSettingWatchState: false,
	}),
}));
function EpisodeCardStub({ episode }: { episode: { id: string } }) {
	return <div data-testid={`episode-${episode.id}`} />;
}

await mock.module("./details-episode-card", () => ({ DetailsEpisodeCard: EpisodeCardStub }));

const { cleanup, render } = await import("@testing-library/react");
const { DetailsEpisodes } = await import("@/pages/web/details/components/details-episodes");

afterEach(() => {
	cleanup();
	coarsePointer = true;
});
registerDomSuite(() => mock.restore());
afterAll(() => mock.restore());

const EPISODES = [
	{
		id: "ep-1",
		seasonId: "season-1",
		imageId: null,
		title: "Pilot",
		overview: null,
		episodeType: "regular" as const,
		episodeNumber: 1,
		absoluteNumber: 1,
		airDate: null,
		preferredMediaFileId: null,
		mediaFiles: [],
	},
];

describe("DetailsEpisodes scrolling", () => {
	test("uses plain page scroll on coarse pointers", () => {
		const view = render(<DetailsEpisodes metadataId="title-1" episodes={EPISODES} />);

		expect(view.getByTestId("episodes-plain-scroll")).toBeTruthy();
		expect(view.getByTestId("episode-ep-1")).toBeTruthy();
		expect(view.container.querySelector('[data-slot="scroll-area"]')).toBeNull();
	});

	test("keeps the custom scroll area on fine pointers", () => {
		coarsePointer = false;
		const view = render(<DetailsEpisodes metadataId="title-1" episodes={EPISODES} />);

		expect(view.queryByTestId("episodes-plain-scroll")).toBeNull();
		expect(view.container.querySelector('[data-slot="scroll-area"]')).toBeTruthy();
	});
});
