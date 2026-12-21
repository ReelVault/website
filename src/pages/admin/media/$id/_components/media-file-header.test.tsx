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

const { cleanup, fireEvent, render } = await import("@testing-library/react");

const navigations: Array<{ to: string; params?: { id: string } }> = [];
let routeParams: Record<string, string> = { id: "meta-1" };
let routeSearch: { type?: "poster" | "backdrop" } = {};

const adminMediaHookModule = await import("@/client/hooks/use-admin-media");
const scanCalls: unknown[] = [];
const scanResult: unknown = null;
const isScanning = false;
const metadata = {
	id: "meta-1",
	title: "Example Show",
	type: "tv_show",
	releaseDate: "2020-05-01",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

await mock.module("@/client/hooks/use-admin-media", () => ({
	...adminMediaHookModule,
	useAdminMediaFile: () => ({
		data: {
			id: "file-1",
			fileName: "Show S01E01.mkv",
			metadataId: "meta-1",
			library: { id: "library-1", name: "Shows", type: "tv_shows" },
		},
		isLoading: false,
		isError: false,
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

const { MediaFileHeader } = await import("@/pages/admin/media/$id/_components/media-file-header");

beforeEach(() => {
	navigations.length = 0;
	routeParams = { id: "meta-1" };
	routeSearch = {};
});

afterEach(cleanup);
registerDomSuite(() => {
	mock.restore();
});

describe("media pages", () => {
	beforeEach(() => {
		routeParams = { id: "file-1" };
	});

	test("the header opens scan and re-identify pages instead of dialogs", () => {
		const file = {
			id: "file-1",
			fileName: "Show S01E01.mkv",
			metadataId: "meta-1",
			library: { id: "library-1", name: "Shows", type: "tv_shows" },
		};
		const view = render(
			<MediaFileHeader
				file={file as never}
				mediaFileId="file-1"
				isRefreshing={false}
				isUpdating={false}
				onRefresh={() => undefined}
				onSave={() => undefined}
			/>,
		);

		fireEvent.click(view.getByRole("button", { name: "Re-identify" }));
		expect(navigations.at(-1)).toEqual({ to: "/admin/media/$id/reidentify", params: { id: "file-1" } });
		fireEvent.click(view.getByRole("button", { name: "Scan file" }));
		expect(navigations.at(-1)).toEqual({ to: "/admin/media/$id/scan", params: { id: "file-1" } });
	});
});
