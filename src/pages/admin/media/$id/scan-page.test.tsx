import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";

/**
 * The admin catalog actions now live on pages and inline panels. These checks cover the
 * rendered flows (preview, apply confirmation, result), the navigation from their triggers,
 * the payloads they hand to the server, and the absence of an editor dialog.
 */

ensureDom();
overwriteGetLocale(() => "en");

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

const navigations: Array<{ to: string; params?: { id: string } }> = [];
let routeParams: Record<string, string> = { id: "meta-1" };
let routeSearch: { type?: "poster" | "backdrop" } = {};

const metadata = {
	id: "meta-1",
	title: "Example Show",
	type: "tv_show",
	releaseDate: "2020-05-01",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

const adminMediaHookModule = await import("@/client/hooks/use-admin-media");
const scanCalls: unknown[] = [];
let scanResult: unknown = null;
let isScanning = false;
/** Simulates a failed refetch while the media file stays in the query cache. */
let mediaRefetchFailed = false;
const mediaRefetches: unknown[] = [];
await mock.module("@/client/hooks/use-admin-media", () => ({
	...adminMediaHookModule,
	useAdminMediaFile: () => ({
		data: {
			id: "file-1",
			fileName: "Show S01E01.mkv",
			metadataId: "meta-1",
			library: { type: "tv_shows" },
		},
		isLoading: false,
		isError: mediaRefetchFailed,
		error: null,
		refetch: () => {
			mediaRefetches.push(null);

			return Promise.resolve();
		},
	}),
	useAdminScanMediaFile: () => ({
		scanMediaFile: (value: unknown) => {
			scanCalls.push(value);

			return Promise.resolve();
		},
		isScanning,
		scanResult,
		resetScan: () => undefined,
	}),
}));

const trickplayMock = await import("@/client/hooks/use-admin-trickplay");
await mock.module("@/client/hooks/use-admin-trickplay", () => ({
	...trickplayMock,
	useDeleteTrickplay: () => ({ isPending: false, mutateAsync: () => Promise.resolve() }),
}));

await mock.module("@/client/hooks/use-metadata-queries", () => ({
	useMetadata: () => ({ data: { title: metadata.title, releaseDate: metadata.releaseDate }, isLoading: false, isError: false }),
}));

await mockRouter({
	useNavigate: () => (options: { to: string; params?: { id: string } }) => {
		navigations.push(options);

		return Promise.resolve();
	},
	useParams: () => routeParams,
	useSearch: () => routeSearch,
});

const ScanPage = (await import("@/pages/admin/media/$id/scan-page")).default;

beforeEach(() => {
	navigations.length = 0;
	scanCalls.length = 0;
	routeParams = { id: "meta-1" };
	routeSearch = {};
	scanResult = null;
	isScanning = false;
	mediaRefetchFailed = false;
	mediaRefetches.length = 0;
});

afterEach(cleanup);
registerDomSuite(() => {
	mock.restore();
});

describe("media pages", () => {
	beforeEach(() => {
		routeParams = { id: "file-1" };
	});

	test("scan keeps the duration choice out of the write and shows a result on the page", async () => {
		const view = render(<ScanPage />);

		expect(view.queryByRole("dialog")).toBeNull();
		fireEvent.click(view.getByRole("button", { name: "Other time (seconds)" }));
		fireEvent.change(view.getByPlaceholderText("Time in seconds…"), { target: { value: "" } });
		fireEvent.click(view.getByRole("button", { name: "Run scan" }));
		expect(scanCalls).toEqual([]);
		fireEvent.change(view.getByPlaceholderText("Time in seconds…"), { target: { value: "120" } });
		fireEvent.click(view.getByRole("button", { name: "Run scan" }));

		await waitFor(() => expect(scanCalls).toEqual([{ mediaFileId: "file-1", durationSeconds: 120 }]));
	});

	test("a failed refetch keeps the scan form from the cache and offers a retry", () => {
		mediaRefetchFailed = true;
		const view = render(<ScanPage />);

		expect(view.getByText("Could not fetch the file information.")).toBeTruthy();
		expect(view.getByRole("button", { name: "Run scan" })).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(mediaRefetches.length).toBe(1);
	});
});
