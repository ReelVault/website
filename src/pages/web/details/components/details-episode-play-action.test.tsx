import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

import type { EpisodeVersionFile } from "./details-episode-utils";

/**
 * Every episode row repeats the same Play and version-picker controls; both
 * must be named by the episode they act on, not by one generic label.
 */

ensureDom();
overwriteGetLocale(() => "en");

await mockRouter();

const { cleanup, render } = await import("@testing-library/react");
const { DetailsEpisodePlayAction } = await import("@/pages/web/details/components/details-episode-play-action");

const noop = () => undefined;

function versionFile(id: string, edition: string, isDefault = false): EpisodeVersionFile {
	return { id, edition, isDefault };
}

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("details episode play action names", () => {
	test("multi-version play and the version picker are named by the episode title", () => {
		const files = [versionFile("file-1", "Remux", true), versionFile("file-2", "Extended")];
		const view = render(
			<DetailsEpisodePlayAction
				files={files}
				defaultFile={files[0]}
				episodeNumber={4}
				episodeTitle="Pilot"
				onSelectForFiles={noop}
				episodeId="episode-1"
			/>,
		);

		expect(view.getByRole("link", { name: "Play Pilot" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Select the episode version for Pilot" })).toBeTruthy();
		expect(view.queryByRole("link", { name: "Play" })).toBeNull();
		expect(view.queryByRole("button", { name: "Select the episode version" })).toBeNull();
	});

	test("single-version play is named by the episode title", () => {
		const view = render(
			<DetailsEpisodePlayAction
				files={[versionFile("file-1", "Remux", true)]}
				mediaFileId="file-1"
				episodeNumber={4}
				episodeTitle="Pilot"
				onSelectForFiles={noop}
				episodeId="episode-1"
			/>,
		);

		expect(view.getByRole("link", { name: "Play Pilot" })).toBeTruthy();
		expect(view.queryByRole("link", { name: "Play" })).toBeNull();
	});

	test("an untitled episode falls back to its number in both names", () => {
		const files = [versionFile("file-1", "Remux", true), versionFile("file-2", "Extended")];
		const view = render(
			<DetailsEpisodePlayAction
				files={files}
				defaultFile={files[0]}
				episodeNumber={2}
				episodeTitle={null}
				onSelectForFiles={noop}
				episodeId="episode-2"
			/>,
		);

		expect(view.getByRole("link", { name: "Play episode 2" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Select the episode version for episode 2" })).toBeTruthy();
	});
});
