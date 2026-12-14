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

const { cleanup, render } = await import("@testing-library/react");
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
				hasData
				error={new Error("files read failed")}
				files={[fileData as never]}
				filteredFiles={[fileData as never]}
				searchQuery=""
				onSearchChange={() => undefined}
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
				hasData={false}
				error={new Error("files read failed")}
				files={[]}
				filteredFiles={[]}
				searchQuery=""
				onSearchChange={() => undefined}
				onRetry={() => undefined}
			/>,
		);

		expect(view.queryByText("movie.mkv")).toBeNull();
		expect(view.getByRole("button", { name: "Try again" })).toBeTruthy();
	});
});
