import { describe, expect, test } from "bun:test";

import { preferredEpisodeMediaFile } from "@/utils/episode-play-navigation";

const files = [
	{ id: "file-default", isDefault: true },
	{ id: "file-newest", isDefault: false },
];

describe("preferred episode media file", () => {
	test("the server preferred id wins over the default flag", () => {
		expect(preferredEpisodeMediaFile(files, "file-newest")?.id).toBe("file-newest");
	});

	test("an explicit server null means no file is preferred, with no local fallback", () => {
		expect(preferredEpisodeMediaFile(files, null)).toBeUndefined();
	});

	test("a server id outside the loaded files is not replaced by a local guess", () => {
		expect(preferredEpisodeMediaFile(files, "file-missing")).toBeUndefined();
	});

	test("an absent server value falls back to the default file, else the first file", () => {
		expect(preferredEpisodeMediaFile(files, undefined)?.id).toBe("file-default");
		expect(
			preferredEpisodeMediaFile(
				[
					{ id: "file-a", isDefault: false },
					{ id: "file-b", isDefault: false },
				],
				undefined,
			)?.id,
		).toBe("file-a");
		expect(preferredEpisodeMediaFile([], undefined)).toBeUndefined();
	});
});
