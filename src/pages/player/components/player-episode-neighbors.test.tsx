import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { EpisodeNeighbors, EpisodeReference } from "@reelvault/sdk/client";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Prev/next controls use server neighbors across seasons and stop at the series edges. */

beforeAll(() => ensureDom());
afterAll(() => unregisterDom());
overwriteGetLocale(() => "en");

const navigate = mock((_options: unknown) => Promise.resolve());
const syncPlaybackProgress = mock(() => Promise.resolve());
const setUserPlayIntent = mock((_playing: boolean) => undefined);
let neighbors: EpisodeNeighbors | undefined;

await mock.module("@tanstack/react-router", () => ({
	useNavigate: () => navigate,
	useSearch: () => ({ collection: false, collectionId: undefined, resume: undefined }),
}));

await mock.module("@/client/hooks/use-episode-navigation", () => ({
	useEpisodeNeighbors: () => ({ data: neighbors, isPending: neighbors === undefined }),
}));

await mock.module("@/pages/player/player-context", () => ({
	usePlayerCast: () => ({ isAvailable: false, phase: "idle" }),
	usePlayerInfo: () => ({ mediaFileId: "file-s1e6", metadataId: "show-1", episodeId: "s1e6" }),
	usePlayerActions: () => ({ syncPlaybackProgress, setUserPlayIntent, videoRef: { current: null } }),
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { PlayerEpisodeNeighbors } = await import("@/pages/player/components/player-episode-neighbors");

const EPISODE = (id: string, season: number, number: number, resume: number | null = null): EpisodeReference => ({
	episodeId: id,
	mediaFileId: `file-${id}`,
	title: `${id} title`,
	seasonNumber: season,
	episodeNumber: number,
	available: true,
	resumePositionSeconds: resume,
});

afterEach(() => {
	cleanup();
	navigate.mockClear();
	syncPlaybackProgress.mockClear();
	setUserPlayIntent.mockClear();
	neighbors = undefined;
});

describe("player episode neighbors", () => {
	test("crosses a season boundary and plays the next episode from the server resume point", () => {
		neighbors = {
			metadataId: "show-1",
			episodeId: "s1e6",
			previous: EPISODE("s1e5", 1, 5),
			next: EPISODE("s2e1", 2, 1, 30),
		};

		const { getByRole, getByText } = render(<PlayerEpisodeNeighbors />);

		expect(getByText("Play from here")).toBeTruthy();
		const next = getByRole("button", { name: "Next episode" });
		expect(next.hasAttribute("disabled")).toBe(false);
		fireEvent.click(next);

		expect(setUserPlayIntent).toHaveBeenCalledWith(true);
		expect(syncPlaybackProgress).toHaveBeenCalled();
		expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ params: { id: "file-s2e1" }, search: { resume: 30 } }));
	});

	test("disables previous at the series start", () => {
		neighbors = { metadataId: "show-1", episodeId: "s1e1", previous: null, next: EPISODE("s1e2", 1, 2) };

		const { getByRole } = render(<PlayerEpisodeNeighbors />);

		expect(getByRole("button", { name: "Previous episode" }).hasAttribute("disabled")).toBe(true);
		expect(getByRole("button", { name: "Next episode" }).hasAttribute("disabled")).toBe(false);
	});

	test("disables next at the series end", () => {
		neighbors = { metadataId: "show-1", episodeId: "s3e8", previous: EPISODE("s3e7", 3, 7), next: null };

		const { getByRole } = render(<PlayerEpisodeNeighbors />);

		expect(getByRole("button", { name: "Next episode" }).hasAttribute("disabled")).toBe(true);
	});

	test("keeps both controls disabled while neighbors are unavailable", () => {
		neighbors = undefined;

		const { getAllByRole } = render(<PlayerEpisodeNeighbors />);

		expect(getAllByRole("button").every((button) => button.hasAttribute("disabled"))).toBe(true);
	});
});
