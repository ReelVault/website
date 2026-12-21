import { afterEach, beforeAll, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import type { AdminLogFileInfo } from "@reelvault/sdk";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * The sidebar's file-type chips are one labelled group, and its context-menu
 * download goes through the SDK's raw `downloadFile` with the file's name as
 * the fallback download name.
 */

ensureDom();
overwriteGetLocale(() => "en");

const downloadFileCalls: string[] = [];
await mockClientResource({
	admin: {
		logs: {
			downloadFile: (fileId: string) => {
				downloadFileCalls.push(fileId);

				return Promise.resolve(new Response("log-line"));
			},
		},
	},
});

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { LogFilesSidebar } = await import("./log-files-sidebar");

const logFile = {
	id: "file-1",
	name: "server-2026-12-15.log",
	size: 10,
	modifiedAt: "2026-12-15T10:00:00Z",
	type: "server",
} as unknown as AdminLogFileInfo;

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
let clickedDownloads: string[] = [];
let clickSpy: { mockRestore: () => void } | undefined;

beforeAll(() => ensureDom());
beforeEach(() => {
	ensureDom();
	downloadFileCalls.length = 0;
	clickedDownloads = [];
	Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: () => "blob:log-file" });
	Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: () => undefined });
	clickSpy = spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
		clickedDownloads.push(this.download);
	});
});

afterEach(() => {
	clickSpy?.mockRestore();
	cleanup();
});
registerDomSuite(() => {
	if (originalCreateObjectURL) Object.defineProperty(URL, "createObjectURL", originalCreateObjectURL);
	else Reflect.deleteProperty(URL, "createObjectURL");
	if (originalRevokeObjectURL) Object.defineProperty(URL, "revokeObjectURL", originalRevokeObjectURL);
	else Reflect.deleteProperty(URL, "revokeObjectURL");
	mock.restore();
});

function renderSidebar() {
	return render(
		<LogFilesSidebar
			files={[logFile]}
			filteredFiles={[logFile]}
			effectiveFileId={logFile.id}
			fileTypeFilter="all"
			isLoadingFiles={false}
			isFullscreen={false}
			onSelectFile={() => undefined}
			onFilterChange={() => undefined}
			onRefetchFiles={() => undefined}
			onDeleteFile={() => undefined}
		/>,
	);
}

describe("log files sidebar", () => {
	test("the file type group is named", () => {
		const view = renderSidebar();

		expect(view.getByRole("group", { name: "File type" })).toBeTruthy();
	});

	test("the context-menu download goes through the SDK with the file name fallback", async () => {
		const view = renderSidebar();
		const trigger = view.getByText("server-2026-12-15.log");

		fireEvent.contextMenu(trigger);
		const downloadItem = await view.findByRole("menuitem", { name: m.downloads_download_file() });
		fireEvent.click(downloadItem);

		await waitFor(() => expect(clickedDownloads).toEqual(["server-2026-12-15.log"]));
		expect(downloadFileCalls).toEqual(["file-1"]);
	});
});
