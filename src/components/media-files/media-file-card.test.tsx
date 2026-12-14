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

await mockRouter();
await mock.module("@/client/hooks/use-libraries", () => ({
	useLibraryLookup: () => ({ library: () => undefined }),
}));
await mock.module("@/client/hooks/use-media", () => ({
	useRefreshMediaFile: () => ({ refreshMediaFile: () => undefined, refreshingMediaFileId: null }),
}));
await mock.module("@/client/hooks/use-viewer", () => ({
	useMePermissions: () => ({ hasPermission: () => true, capabilities: {} }),
}));
await mock.module("@/plugin-host/slot-host.lazy", () => ({ PluginSlotHost: () => null }));

const { cleanup, render } = await import("@testing-library/react");
const { MediaFileCard } = await import("@/components/media-files/media-file-card");

const file = {
	id: "file-1",
	fileName: "movie.mkv",
	filePath: "/media/movie.mkv",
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

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("media file card action names", () => {
	test("download, reassign, refresh, play and copy-path are named by the file", () => {
		const view = render(<MediaFileCard file={file} />);

		expect(view.getByRole("button", { name: "Download movie.mkv for offline" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Change metadata assignment for file movie.mkv" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Refresh ffprobe info for file movie.mkv" })).toBeTruthy();
		expect(view.getByRole("link", { name: "Play movie.mkv" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Copy path of file movie.mkv" })).toBeTruthy();
		expect(view.queryByRole("button", { name: "Download for offline" })).toBeNull();
		expect(view.queryByRole("button", { name: "Change metadata assignment" })).toBeNull();
		expect(view.queryByRole("button", { name: "Refresh ffprobe info" })).toBeNull();
		expect(view.queryByRole("link", { name: "Play" })).toBeNull();
		expect(view.queryByRole("button", { name: "Copy" })).toBeNull();
	});
});
