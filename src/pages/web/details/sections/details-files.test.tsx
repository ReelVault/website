import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { MediaFile } from "@reelvault/sdk";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/** Identical files from two roots collapse into one row with a copies badge. */

const PLAY_LINK = /Play/;
const TRY_AGAIN_LINK = /try again/i;

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

await mockRouter();

let files: MediaFile[] = [];
let pending = false;
let failed = false;
let refetches = 0;
const refetchFiles = () => {
	refetches += 1;

	return undefined;
};
await mock.module("@/client/hooks/use-viewer", () => ({ useViewer: () => ({ hasPermission: () => false }) }));
await mock.module("@/client/hooks/use-media", () => ({
	useMediaFilesByMetadata: () =>
		pending || failed
			? { data: undefined, isPending: pending, isError: failed, error: failed ? new Error("boom") : null, refetch: refetchFiles }
			: { data: files, isPending: false, isError: false, error: null, refetch: refetchFiles },
	useRefreshMediaFile: () => ({ refreshMediaFile: () => undefined, refreshingMediaFileId: null }),
}));
await mock.module("@/client/hooks/use-me-playback", () => ({ usePlaybackProgress: () => ({ data: undefined }) }));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { DetailsFiles } = await import("@/pages/web/details/sections/details-files");

function makeFile(id: string, filePath: string, fileName = "movie.mkv", edition = "Remux"): MediaFile {
	const createdAt = new Date("2026-01-01T00:00:00.000Z");

	return {
		id,
		createdAt,
		updatedAt: createdAt,
		bitRate: 4000,
		duration: 3600,
		edition,
		episodeId: null,
		fileName,
		filePath,
		formatName: "matroska",
		isDefault: false,
		isEnabled: true,
		libraryId: "library-1",
		metadataId: "title-1",
		movieId: null,
		qualityTag: null,
		size: 5_000_000_000,
		source: null,
		sourceMtimeMs: null,
	};
}

afterEach(() => cleanup());
registerDomSuite(() => {
	mock.restore();
});

describe("duplicate video versions", () => {
	test("copies with the same name and size get a badge and distinct parent folders", () => {
		files = [
			makeFile("file-a", "/media/primary/Anthology/movie.mkv"),
			makeFile("file-b", "/media/backup/Anthology/movie.mkv"),
			makeFile("file-c", "/media/primary/Extras/other.mkv", "other.mkv", "Extended"),
		];

		const view = render(<DetailsFiles metadataId="title-1" />);

		expect(view.getAllByText("2 copies")).toHaveLength(1);
		expect(view.getAllByText("Folder: /media/primary/Anthology")).toHaveLength(1);
		expect(view.getAllByText("Folder: /media/primary/Extras")).toHaveLength(1);
		expect(view.queryByText("Folder: /media/backup/Anthology")).toBeNull();
		expect(view.queryByText("2 copies", { selector: "h3" })).toBeNull();
		expect(view.getAllByRole("link", { name: PLAY_LINK }).map((link) => link.getAttribute("href"))).toEqual([
			"/player/file-a",
			"/player/file-c",
		]);
		expect(view.getByRole("link", { name: "Play: Remux" }).getAttribute("href")).toBe("/player/file-a");
		expect(view.getByRole("link", { name: "Play: Extended" }).getAttribute("href")).toBe("/player/file-c");
		expect(view.queryByRole("link", { name: "Play" })).toBeNull();
	});

	test("a single version keeps no copies badge", () => {
		files = [makeFile("file-a", "/media/primary/Anthology/movie.mkv")];

		const view = render(<DetailsFiles metadataId="title-1" />);

		expect(view.container.textContent).toBe("");
	});

	test("a pending files query renders the section skeleton instead of the fetch-failed state", () => {
		pending = true;
		try {
			const view = render(<DetailsFiles metadataId="title-1" />);

			expect(view.getByText("Available video versions")).toBeTruthy();
			expect(view.getByRole("status")).toBeTruthy();
			expect(view.container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(2);
			expect(view.queryByText("Could not fetch video versions.")).toBeNull();
		} finally {
			pending = false;
		}
	});

	test("a server play refusal stays visible at every version play action", () => {
		files = [
			makeFile("file-a", "/media/primary/Anthology/movie.mkv"),
			makeFile("file-c", "/media/primary/Extras/other.mkv", "other.mkv", "Extended"),
		];

		const view = render(<DetailsFiles metadataId="title-1" actions={{ play: { allowed: false, reason: "play.no_files" } }} />);

		const reasons = view.getAllByText("No media files");
		expect(reasons).toHaveLength(2);
		for (const reason of reasons) {
			expect(reason.id).toBeTruthy();
		}
		const described = [...view.container.querySelectorAll("[aria-describedby]")];
		expect(described.length).toBeGreaterThan(0);
		for (const control of described) {
			const targetId = control.getAttribute("aria-describedby") as string;
			expect(view.container.querySelector(`[id="${targetId}"]`)?.textContent).toBe("No media files");
		}
	});

	test("a failed files query keeps the fetch-failed state with retry", () => {
		failed = true;
		try {
			const view = render(<DetailsFiles metadataId="title-1" />);

			expect(view.getByText("Could not fetch video versions.")).toBeTruthy();

			fireEvent.click(view.getByRole("button", { name: TRY_AGAIN_LINK }));
			expect(refetches).toBe(1);
		} finally {
			failed = false;
			refetches = 0;
		}
	});
});
