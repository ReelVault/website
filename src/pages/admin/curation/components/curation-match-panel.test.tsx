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

const { cleanup, fireEvent, render, waitFor, within } = await import("@testing-library/react");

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

const finding = {
	libraryId: "lib-1",
	filePath: "/media/Show S01E01.mkv",
	fileName: "Show S01E01.mkv",
	source: "scan" as const,
	reason: "no_metadata_match" as const,
	status: "active" as const,
	blocked: false,
	mediaFileId: null,
	suspect: null,
	decodeErrors: null,
};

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

const { CurationMatchPanel } = await import("@/pages/admin/curation/components/curation-match-panel");

// The confirmation content is lazily loaded; opening it once here (the
// combined file's earlier tests used to warm it the same way) loads its chunk
// so the first open below does not suspend.
const { ConfirmAction } = await import("@/components/confirm-action");
const warmUp = render(
	<ConfirmAction trigger={<button type="button">Warm up</button>} title="Warm up" description="Warm up" onConfirm={() => undefined} />,
);
fireEvent.click(await warmUp.findByRole("button", { name: "Warm up" }));
await within(warmUp.baseElement).findByRole("alertdialog");
warmUp.unmount();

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
	test("match previews every selected path and confirms before writing", async () => {
		const onApplied = mock(() => undefined);
		const view = render(
			<CurationMatchPanel
				selected={[finding, { ...finding, filePath: "/media/Show S01E02.mkv" }]}
				onApplied={onApplied}
				onClose={() => undefined}
			/>,
		);

		expect(view.queryByRole("dialog")).toBeNull();
		fireEvent.change(view.getByLabelText("Metadata ID"), { target: { value: "meta-1" } });
		fireEvent.click(view.getByRole("button", { name: "Preview" }));
		view.rerender(
			<CurationMatchPanel
				selected={[finding, { ...finding, filePath: "/media/Show S01E02.mkv" }]}
				onApplied={onApplied}
				onClose={() => undefined}
			/>,
		);

		await waitFor(() => expect(view.getByText("2 files checked")).toBeTruthy());
		expect(matchCalls[0]).toEqual({
			libraryId: "lib-1",
			metadataId: "meta-1",
			filePaths: ["/media/Show S01E01.mkv", "/media/Show S01E02.mkv"],
			dryRun: true,
		});

		fireEvent.click(view.getByRole("button", { name: "Apply match" }));
		expect(view.getByText("Match 2 files?")).toBeTruthy();
		fireEvent.click(view.getAllByRole("button", { name: "Apply match" }).at(-1) as Element);

		await waitFor(() =>
			expect(matchCalls.at(-1)).toEqual({
				libraryId: "lib-1",
				metadataId: "meta-1",
				filePaths: ["/media/Show S01E01.mkv", "/media/Show S01E02.mkv"],
				dryRun: false,
			}),
		);
		expect(onApplied).toHaveBeenCalledTimes(1);
	});

	test("match hides the preview when the metadata id changes after previewing", async () => {
		const view = render(
			<CurationMatchPanel
				selected={[finding, { ...finding, filePath: "/media/Show S01E02.mkv" }]}
				onApplied={() => undefined}
				onClose={() => undefined}
			/>,
		);

		fireEvent.change(view.getByLabelText("Metadata ID"), { target: { value: "meta-1" } });
		fireEvent.click(view.getByRole("button", { name: "Preview" }));

		await waitFor(() => expect(view.getByText("2 files checked")).toBeTruthy());

		fireEvent.change(view.getByLabelText("Metadata ID"), { target: { value: "meta-2" } });

		expect(view.queryByText("2 files checked")).toBeNull();
		expect(view.queryByRole("button", { name: "Apply match" })).toBeNull();
		expect(matchCalls).toHaveLength(1);
	});

	test("match hides the preview when the selection changes after previewing", async () => {
		const view = render(
			<CurationMatchPanel
				selected={[finding, { ...finding, filePath: "/media/Show S01E02.mkv" }]}
				onApplied={() => undefined}
				onClose={() => undefined}
			/>,
		);

		fireEvent.change(view.getByLabelText("Metadata ID"), { target: { value: "meta-1" } });
		fireEvent.click(view.getByRole("button", { name: "Preview" }));

		await waitFor(() => expect(view.getByText("2 files checked")).toBeTruthy());

		view.rerender(<CurationMatchPanel selected={[finding]} onApplied={() => undefined} onClose={() => undefined} />);

		expect(view.queryByText("2 files checked")).toBeNull();
		expect(view.queryByRole("button", { name: "Apply match" })).toBeNull();
		expect(matchCalls).toHaveLength(1);
	});
});
