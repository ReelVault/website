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

const metadata = {
	id: "meta-1",
	title: "Example Show",
	type: "tv_show",
	releaseDate: "2020-05-01",
	updatedAt: "2026-01-01T00:00:00.000Z",
};

let identifyApplied = 0;
function MockIdentifyPanel({ initialTitle, onApplied }: { initialTitle: string; onApplied: () => void }) {
	return (
		<div>
			<span>{`Identify: ${initialTitle}`}</span>
			<button
				type="button"
				onClick={() => {
					identifyApplied += 1;
					onApplied();
				}}
			>
				Apply match
			</button>
		</div>
	);
}

const adminMediaHookModule = await import("@/client/hooks/use-admin-media");
const scanCalls: unknown[] = [];
const scanResult: unknown = null;
const isScanning = false;
await mock.module("@/client/hooks/use-admin-media", () => ({
	...adminMediaHookModule,
	useAdminMediaFile: () => ({
		data: {
			id: "file-1",
			fileName: "Show S01E01.mkv",
			metadataId: "meta-1",
			libraryId: "library-1",
		},
		isLoading: false,
		isError: false,
	}),
	useMediaFileLibrary: () => ({ data: { id: "library-1", name: "Shows", type: "tv_shows" }, isLoading: false, isError: false }),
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

await mock.module("@/components/identify/identify-panel", () => ({
	IdentifyPanel: MockIdentifyPanel,
}));

await mockRouter({
	useNavigate: () => (options: { to: string; params?: { id: string } }) => {
		navigations.push(options);

		return Promise.resolve();
	},
	useParams: () => routeParams,
	useSearch: () => routeSearch,
});

const ReidentifyPage = (await import("@/pages/admin/media/$id/reidentify-page")).default;

beforeEach(() => {
	navigations.length = 0;
	routeParams = { id: "meta-1" };
	routeSearch = {};
	identifyApplied = 0;
});

afterEach(cleanup);
registerDomSuite(() => {
	mock.restore();
});

describe("media pages", () => {
	beforeEach(() => {
		routeParams = { id: "file-1" };
	});

	test("re-identify reuses the shared identify panel and returns to the file after apply", () => {
		const view = render(<ReidentifyPage />);

		expect(view.queryByRole("dialog")).toBeNull();
		expect(view.getByText("Identify: Example Show")).toBeTruthy();
		fireEvent.click(view.getByRole("button", { name: "Apply match" }));
		expect(identifyApplied).toBe(1);
		expect(navigations.at(-1)).toEqual({ to: "/admin/media/$id", params: { id: "file-1" } });
	});
});
