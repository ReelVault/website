import { afterAll, afterEach, beforeAll, describe, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

function MediaFileCardStub({ file }: { file: { fileName: string } }) {
	return <div>{file.fileName}</div>;
}
function LazyRenderStub({ children }: { children: () => ReactNode }) {
	return <>{children()}</>;
}

const FAILURE_TEXT = /Could not|failed/i;

await mock.module("@/components/media-files/media-file-card", () => ({
	MediaFileCard: MediaFileCardStub,
}));
await mock.module("@/components/lazy-render", () => ({
	LazyRender: LazyRenderStub,
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { MediaFilesList } = await import("@/components/media-files/media-files-list");

const fileData = { id: "file-1", fileName: "movie.mkv" };

afterEach(() => cleanup());
afterAll(() => mock.restore());
registerDomSuite();

describe("media files list", () => {
	test("a failed refetch keeps the cached file cards", () => {
		const view = render(
			<MediaFilesList
				isPending={false}
				isError
				isFetching={false}
				hasData
				error={new Error("files read failed")}
				files={[fileData as never]}
				total={1}
				page={1}
				totalPages={1}
				searchQuery=""
				appliedSearchQuery=""
				onSearchChange={() => undefined}
				onPageChange={() => undefined}
				onRetry={() => undefined}
			/>,
		);

		expect(view.getByText("movie.mkv")).toBeTruthy();
		expect(view.queryByText(FAILURE_TEXT)).toBeNull();
	});

	test("a cold failure without cached files shows the error state", () => {
		const view = render(
			<MediaFilesList
				isPending={false}
				isError
				isFetching={false}
				hasData={false}
				error={new Error("files read failed")}
				files={[]}
				total={0}
				page={1}
				totalPages={0}
				searchQuery=""
				appliedSearchQuery=""
				onSearchChange={() => undefined}
				onPageChange={() => undefined}
				onRetry={() => undefined}
			/>,
		);

		expect(view.queryByText("movie.mkv")).toBeNull();
		expect(view.getByRole("button", { name: "Try again" })).toBeTruthy();
	});

	test("an empty server page explains an active search instead of showing no files assigned", () => {
		const view = render(
			<MediaFilesList
				isPending={false}
				isError={false}
				isFetching={false}
				hasData
				error={null}
				files={[]}
				total={0}
				page={1}
				totalPages={0}
				searchQuery="needle"
				appliedSearchQuery="needle"
				onSearchChange={() => undefined}
				onPageChange={() => undefined}
				onRetry={() => undefined}
			/>,
		);

		expect(view.getByText("No files match the search criteria.")).toBeTruthy();
		expect(view.queryByText("No video files are assigned to this metadata.")).toBeNull();
		expect(view.getByRole("textbox", { name: "Search files by name, path, id, edition, quality or source…" })).toBeTruthy();
	});

	test("an empty result without a search says no files are assigned", () => {
		const view = render(
			<MediaFilesList
				isPending={false}
				isError={false}
				isFetching={false}
				hasData
				error={null}
				files={[]}
				total={0}
				page={1}
				totalPages={0}
				searchQuery=""
				appliedSearchQuery=""
				onSearchChange={() => undefined}
				onPageChange={() => undefined}
				onRetry={() => undefined}
			/>,
		);

		expect(view.getByText("No video files are assigned to this metadata.")).toBeTruthy();
		expect(view.queryByText("No files match the search criteria.")).toBeNull();
	});

	test("an out-of-range page with files still in the title explains the empty page", () => {
		const view = render(
			<MediaFilesList
				isPending={false}
				isError={false}
				isFetching={false}
				hasData
				error={null}
				files={[]}
				total={150}
				page={2}
				totalPages={1}
				searchQuery=""
				appliedSearchQuery=""
				onSearchChange={() => undefined}
				onPageChange={() => undefined}
				onRetry={() => undefined}
			/>,
		);

		expect(view.getByText("No files on this page.")).toBeTruthy();
		expect(view.queryByText("No video files are assigned to this metadata.")).toBeNull();
	});

	test("pagination asks the hook for the next server page", () => {
		let requestedPage: number | undefined;
		const view = render(
			<MediaFilesList
				isPending={false}
				isError={false}
				isFetching={false}
				hasData
				error={null}
				files={[fileData as never]}
				total={150}
				page={1}
				totalPages={2}
				searchQuery=""
				appliedSearchQuery=""
				onSearchChange={() => undefined}
				onPageChange={(page) => {
					requestedPage = page;
				}}
				onRetry={() => undefined}
			/>,
		);

		fireEvent.click(view.getByRole("button", { name: "Go to next page" }));

		expect(requestedPage).toBe(2);
	});
});
