import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import type { MediaFile } from "@reelvault/sdk";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** Duplicate versions stay separate rows but explain which folder each one came from. */

const PLAY_LINK = /Play/;

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

function MockLink({ to, params, children, ...props }: { to: string; params?: { id: string }; children: ReactNode }) {
	return (
		<a href={params?.id ? to.replace("$id", params.id) : to} {...props}>
			{children}
		</a>
	);
}
const router = await import("@tanstack/react-router");
await mock.module("@tanstack/react-router", () => ({ ...router, Link: MockLink }));

let files: MediaFile[] = [];
await mock.module("@/client/hooks/use-metadata-queries", () => ({
	useDetailsView: () => ({
		data: { mediaFiles: files, userState: { progress: null }, actions: {} },
		error: null,
		refetch: () => undefined,
	}),
}));
await mock.module("@/client/hooks/use-viewer", () => ({ useViewer: () => ({ hasPermission: () => false }) }));
await mock.module("@/client/hooks/use-media", () => ({
	useRefreshMediaFile: () => ({ refreshMediaFile: () => undefined, refreshingMediaFileId: null }),
}));

const { cleanup, render } = await import("@testing-library/react");
const { DetailsFiles } = await import("@/pages/web/details/sections/details-files");

function makeFile(id: string, filePath: string, fileName = "movie.mkv"): MediaFile {
	const createdAt = new Date("2026-01-01T00:00:00.000Z");

	return {
		id,
		createdAt,
		updatedAt: createdAt,
		bitRate: 4000,
		duration: 3600,
		edition: "Remux",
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
afterAll(async () => {
	await new Promise<void>((resolve) => {
		setTimeout(resolve, 0);
	});
	mock.restore();
	unregisterDom();
});

describe("duplicate video versions", () => {
	test("copies with the same name and size get a badge and distinct parent folders", () => {
		files = [
			makeFile("file-a", "/media/primary/Anthology/movie.mkv"),
			makeFile("file-b", "/media/backup/Anthology/movie.mkv"),
			makeFile("file-c", "/media/primary/Extras/other.mkv", "other.mkv"),
		];

		const view = render(<DetailsFiles metadataId="title-1" />);

		expect(view.getAllByText("2 copies")).toHaveLength(2);
		expect(view.getAllByText("Folder: /media/primary/Anthology")).toHaveLength(1);
		expect(view.getAllByText("Folder: /media/backup/Anthology")).toHaveLength(1);
		expect(view.getAllByText("Folder: /media/primary/Extras")).toHaveLength(1);
		expect(view.getAllByTitle("/media/primary/Anthology").length).toBeGreaterThan(0);
		expect(view.getAllByTitle("/media/backup/Anthology").length).toBeGreaterThan(0);
		expect(view.queryByText("2 copies", { selector: "h3" })).toBeNull();
		expect(view.getAllByRole("link", { name: PLAY_LINK }).map((link) => link.getAttribute("href"))).toEqual([
			"/player/file-a",
			"/player/file-b",
			"/player/file-c",
		]);
	});

	test("a single version keeps no copies badge", () => {
		files = [makeFile("file-a", "/media/primary/Anthology/movie.mkv")];

		const view = render(<DetailsFiles metadataId="title-1" />);

		expect(view.container.textContent).toBe("");
	});
});
