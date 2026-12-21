import { afterEach, beforeAll, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import type { AdminLogFileInfo } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * The logs page downloads through the SDK's raw log methods (`downloadFile`
 * for the active file — `current` when none is selected — and
 * `downloadBundle` for the whole journal), saved by the shared blob helper
 * under the server filename, falling back to the file's own name.
 */

ensureDom();
overwriteGetLocale(() => "en");

const logFile = {
	id: "file-1",
	name: "server-2026-12-15.log",
	size: 10,
	modifiedAt: "2026-12-15T10:00:00Z",
	type: "server",
} as unknown as AdminLogFileInfo;

await mock.module("@/client/hooks/use-admin-logs", () => ({
	useAdminLogFiles: () => ({
		files: [logFile],
		isLoading: false,
		refetch: () => Promise.resolve(),
		deleteLogFile: () => Promise.resolve(),
		isDeleting: false,
		cleanupLogs: () => undefined,
		isCleaningUp: false,
	}),
	useAdminLogs: () => ({
		logs: [],
		total: 0,
		totalPages: 1,
		truncated: false,
		windowBytes: 0,
		hasData: true,
		isLoading: false,
		isFetching: false,
		error: null,
		refetch: () => Promise.resolve(),
	}),
}));

const downloadFileCalls: string[] = [];
const bannerState = { bundleCalls: 0 };
let fileResponse: () => Promise<Response> = () => Promise.resolve(new Response("log-line"));
let bundleResponseCds = 'attachment; filename="logs-2026-12-15.zip"';

await mockClientResource({
	admin: {
		logs: {
			downloadFile: (fileId: string) => {
				downloadFileCalls.push(fileId);

				return fileResponse();
			},
			downloadBundle: () => {
				bannerState.bundleCalls++;

				return Promise.resolve(new Response("zip-bytes", { headers: { "content-disposition": bundleResponseCds } }));
			},
		},
	},
});

const { cleanup, renderHook, waitFor } = await import("@testing-library/react");
const { useLogsPageController } = await import("./use-logs-page-controller");

const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
let createdBlobs: Blob[] = [];
let revokedUrls: string[] = [];
let clickedLinks: Array<{ href: string; download: string }> = [];
let clickSpy: { mockRestore: () => void } | undefined;

beforeAll(() => ensureDom());
beforeEach(() => {
	ensureDom();
	downloadFileCalls.length = 0;
	bannerState.bundleCalls = 0;
	createdBlobs = [];
	revokedUrls = [];
	clickedLinks = [];
	fileResponse = () => Promise.resolve(new Response("log-line"));
	bundleResponseCds = 'attachment; filename="logs-2026-12-15.zip"';

	Object.defineProperty(URL, "createObjectURL", {
		configurable: true,
		writable: true,
		value: (blob: Blob) => {
			createdBlobs.push(blob);

			return "blob:log-download";
		},
	});
	Object.defineProperty(URL, "revokeObjectURL", {
		configurable: true,
		writable: true,
		value: (url: string) => {
			revokedUrls.push(url);
		},
	});
	clickSpy = spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
		clickedLinks.push({ href: this.href, download: this.download });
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

describe("useLogsPageController downloads", () => {
	test("downloads the active file through the SDK, falling back to the file name", async () => {
		const { result } = renderHook(() => useLogsPageController());

		result.current.handleDownload();

		await waitFor(() => expect(clickedLinks).toHaveLength(1));
		expect(downloadFileCalls).toEqual(["file-1"]);
		expect(clickedLinks[0]?.download).toBe("server-2026-12-15.log");
		expect(await createdBlobs[0]?.text()).toBe("log-line");
		expect(revokedUrls).toEqual(["blob:log-download"]);
	});

	test("downloads the bundle through the SDK under the server filename", async () => {
		const { result } = renderHook(() => useLogsPageController());

		result.current.handleDownloadAll();

		await waitFor(() => expect(clickedLinks).toHaveLength(1));
		expect(bannerState.bundleCalls).toBe(1);
		expect(clickedLinks[0]?.download).toBe("logs-2026-12-15.zip");
		expect(await createdBlobs[0]?.text()).toBe("zip-bytes");
	});
});
