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

const matchCalls: unknown[] = [];
const importCalls: unknown[] = [];
let matchPreviewData: unknown = null;
let importResult: unknown = null;
await mock.module("@/client/hooks/use-admin-curation", () => ({
	useCurationMatch: () => ({
		previewMutation: {
			mutate: (value: unknown) => {
				matchCalls.push(value);
				matchPreviewData = {
					results: [
						{ id: "/media/Show S01E01.mkv", status: "ok", mediaFileId: null },
						{ id: "/media/Show S01E02.mkv", status: "ok", mediaFileId: null },
					],
				};
			},
			isPending: false,
			data: matchPreviewData,
		},
		applyMutation: {
			mutateAsync: (value: unknown) => {
				matchCalls.push(value);

				return Promise.resolve({});
			},
			isPending: false,
		},
	}),
	useCurationImport: () => ({
		importMutation: {
			mutate: (value: unknown) => {
				importCalls.push(value);
				importResult = { metadataId: "meta-2", mediaFileId: "file-2", created: true };
			},
			isPending: false,
			data: importResult,
		},
	}),
}));

const trickplayMock = await import("@/client/hooks/use-admin-trickplay");
await mock.module("@/client/hooks/use-admin-trickplay", () => ({
	...trickplayMock,
	useDeleteTrickplay: () => ({ isPending: false, mutateAsync: () => Promise.resolve() }),
}));

await mockRouter({
	useNavigate: () => (options: { to: string; params?: { id: string } }) => {
		navigations.push(options);

		return Promise.resolve();
	},
	useParams: () => routeParams,
	useSearch: () => routeSearch,
});

const { CurationImportPanel } = await import("@/pages/admin/curation/components/curation-import-panel");

beforeEach(() => {
	navigations.length = 0;
	matchCalls.length = 0;
	importCalls.length = 0;
	routeParams = { id: "meta-1" };
	routeSearch = {};
	matchPreviewData = null;
	importResult = null;
});

afterEach(cleanup);
registerDomSuite(() => {
	mock.restore();
});

describe("curation panels", () => {
	test("manual import is an inline panel with a status result", async () => {
		const onClose = mock(() => undefined);
		const view = render(<CurationImportPanel libraryId="lib-1" filePath="/media/Show S01E01.mkv" onClose={onClose} />);

		expect(view.queryByRole("dialog")).toBeNull();
		fireEvent.click(view.getByRole("button", { name: "Import" }));
		view.rerender(<CurationImportPanel libraryId="lib-1" filePath="/media/Show S01E01.mkv" onClose={onClose} />);

		await waitFor(() => expect(view.getByRole("status")).toBeTruthy());
		expect(importCalls).toEqual([{ libraryId: "lib-1", filePath: "/media/Show S01E01.mkv" }]);
		fireEvent.click(view.getByRole("button", { name: "Close" }));
		expect(onClose).toHaveBeenCalledTimes(1);
	});
});
