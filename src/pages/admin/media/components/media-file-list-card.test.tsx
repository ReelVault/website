import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { MediaFileListItem, RequireFields } from "@reelvault/sdk";

import type { adminMediaFileFields } from "@/client/utils/fields";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * Every other action on the card is named by the file (open/edit/delete); the
 * selection checkbox must be too — a bare "Select file" is identical on every card.
 */
ensureDom();
overwriteGetLocale(() => "en");

await mockRouter({ useNavigate: () => () => Promise.resolve() });
await mock.module("@/client/hooks/use-libraries", () => ({
	useLibraryLookup: () => ({ library: () => undefined }),
}));
await mock.module("@/pages/admin/media/components/media-file-list-context-menu", () => ({ MediaFileListContextMenu: () => null }));

const { cleanup, render } = await import("@testing-library/react");
const { MediaFileListCard } = await import("@/pages/admin/media/components/media-file-list-card");

type MediaListRow = RequireFields<MediaFileListItem, typeof adminMediaFileFields> & Pick<MediaFileListItem, "configuration">;

const noop = () => undefined;

const file = {
	id: "file-1",
	fileName: "movie.mkv",
	configuration: { filePath: "/media/movie.mkv" },
	libraryId: "library-1",
	episodeId: null,
	qualityTag: null,
	source: null,
	formatName: null,
	isDefault: true,
	size: 0,
	duration: 3600,
	audioStreamCount: 0,
	subtitleCount: 0,
} as unknown as MediaListRow;

afterEach(cleanup);
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("admin media file card selection", () => {
	test("the checkbox is named by the file it selects", () => {
		const view = render(
			<MediaFileListCard file={file} isDeleting={false} selected={false} onToggleSelect={noop} onDelete={() => Promise.resolve()} />,
		);

		expect(view.getByRole("checkbox", { name: "Select file movie.mkv" })).toBeTruthy();
		expect(view.queryByRole("checkbox", { name: "Select file" })).toBeNull();
	});
});
