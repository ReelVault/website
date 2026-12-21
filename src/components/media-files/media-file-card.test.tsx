import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { MediaFileListItem } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * Every media file card repeats the same header actions; each must be named
 * by the file it acts on, not by one generic label shared by all cards.
 */

ensureDom();
overwriteGetLocale(() => "en");

const noop = () => null;

await mockRouter();
await mock.module("@/client/hooks/use-libraries", () => ({
	useLibraryLookup: () => ({ library: noop }),
}));
await mock.module("@/client/hooks/use-media", () => ({
	useRefreshMediaFile: () => ({ refreshMediaFile: noop, refreshingMediaFileId: null }),
}));
let downloadsEnabled = true;
await mock.module("@/client/hooks/use-viewer", () => ({
	useMePermissions: () => ({
		hasPermission: () => true,
		capabilities: { trickplay: true, downloads: downloadsEnabled, cast: true, discovery: true },
	}),
}));
await mock.module("@/plugin-host/slot-host.lazy", () => ({ PluginSlotHost: () => null }));

const { cleanup, render } = await import("@testing-library/react");
const { MediaFileCard } = await import("@/components/media-files/media-file-card");

const file = {
	id: "file-1",
	fileName: "movie.mkv",
	libraryId: "library-1",
	edition: null,
	qualityTag: null,
	source: null,
	formatName: null,
	isDefault: false,
	videoStreams: [],
	audioStreams: [],
	subtitles: [],
} as unknown as MediaFileListItem;

afterEach(() => {
	cleanup();
	downloadsEnabled = true;
});
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("media file card actions", () => {
	test("download, reassign, refresh and play are named by the file", () => {
		const view = render(<MediaFileCard file={file} />);

		const download = view.getByRole("button", { name: "Download movie.mkv for offline" });
		expect(download).toBeTruthy();
		expect(download.hasAttribute("disabled")).toBe(false);
		expect(view.getByRole("button", { name: "Change metadata assignment for file movie.mkv" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Refresh ffprobe info for file movie.mkv" })).toBeTruthy();
		expect(view.getByRole("link", { name: "Play movie.mkv" })).toBeTruthy();
		expect(view.queryByRole("button", { name: "Download for offline" })).toBeNull();
		expect(view.queryByRole("button", { name: "Change metadata assignment" })).toBeNull();
		expect(view.queryByRole("button", { name: "Refresh ffprobe info" })).toBeNull();
		expect(view.queryByRole("link", { name: "Play" })).toBeNull();
	});

	test("download is disabled when the server turns the downloads capability off", () => {
		downloadsEnabled = false;
		const view = render(<MediaFileCard file={file} />);

		const download = view.getByRole("button", { name: "Download movie.mkv for offline" });
		expect(download.hasAttribute("disabled")).toBe(true);
	});
});
