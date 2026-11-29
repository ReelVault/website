import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import type { ReactNode } from "react";
import type { DownloadsListParams, PinnedDownloadJob } from "@/client/downloads-api";
import type { DownloadBatchAction } from "@/client/utils/download-batch";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The list comes from the server with its page parameters; the page only renders and selects it. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

function job(id: string, metadataId: string | null, status: PinnedDownloadJob["status"] = "completed"): PinnedDownloadJob {
	return {
		id,
		mediaFileId: `file-${id}`,
		metadataId,
		quality: "720p-mobile",
		status,
		progressPercent: status === "completed" ? 100 : 40,
		sizeBytes: 1000,
		fileName: `${id}.mp4`,
		downloadUrl: status === "completed" ? `/v1/downloads/${id}/file` : null,
		errorCode: null,
		createdAt: "2026-11-01T10:00:00.000Z",
		updatedAt: "2026-11-01T11:00:00.000Z",
		pinned: false,
		actions: { delete: { allowed: true }, refresh: { allowed: status === "failed" }, cancel: { allowed: status === "processing" } },
	};
}

let jobs: PinnedDownloadJob[] = [];
let failedList = false;
const listParams: DownloadsListParams[] = [];
const batchCalls: Array<{ jobIds: string[]; action: DownloadBatchAction }> = [];

await mock.module("@/client/hooks/use-downloads", () => ({
	useUserDownloads: (params: DownloadsListParams) => {
		listParams.push(params);

		return { data: jobs, isLoading: false, isError: failedList, error: new Error("boom"), refetch: mock() };
	},
	useUserDownloadQuota: () => ({ data: { usedBytes: 10, maxBytes: 100 } }),
	useAutoDeletePreview: () => ({ data: { count: 0 }, isLoading: false, isError: false }),
	useSetDownloadPinned: () => ({
		isPending: false,
		mutateAsync: mock(() => Promise.resolve({ success: true as const, pinned: true })),
	}),
	useSmartDownloadPlan: () => ({ data: undefined, isLoading: false, isError: false, error: undefined, refetch: mock() }),
	useQueueSmartDownloads: () => ({ isPending: false, mutateAsync: mock(() => Promise.resolve()) }),
	useDeleteDownload: () => ({ mutateAsync: mock(() => Promise.resolve()), isPending: false }),
	useRetryDownload: () => ({ mutateAsync: mock(() => Promise.resolve()), isPending: false }),
	useDownloadBatchAction: () => ({
		isPending: false,
		mutateAsync: (payload: { jobIds: string[]; action: DownloadBatchAction }) => {
			batchCalls.push(payload);

			return Promise.resolve({ succeeded: payload.jobIds, failed: [] });
		},
	}),
	getDownloadFileUrl: (jobId: string) => `/downloads/${jobId}/file`,
}));

await mock.module("@/client/hooks/use-metadata-queries", () => ({
	useMetadataCards: () => ({ data: [{ id: "series-a", title: "Series A" }] }),
}));

function MockConfirmAction({ trigger }: { trigger: ReactNode }) {
	return trigger;
}

await mock.module("@/components/confirm-action", () => ({ ConfirmAction: MockConfirmAction }));

function MockLink({ to, params, children, ...props }: { to: string; params?: { id: string }; children: ReactNode }) {
	return (
		<a href={params?.id ? to.replace("$id", params.id) : to} {...props}>
			{children}
		</a>
	);
}

await mock.module("@tanstack/react-router", () => ({ Link: MockLink }));

const EMPTY_LIST_HINT = /No files have been queued for download yet/;

const { default: DownloadsPage } = await import("@/pages/user/downloads/downloads-page");

async function renderPage() {
	let view: ReturnType<typeof render> | undefined;

	await act(async () => {
		await Promise.resolve();
		view = render(<DownloadsPage />);
	});

	return view as ReturnType<typeof render>;
}

beforeEach(() => {
	jobs = [];
	failedList = false;
	listParams.length = 0;
	batchCalls.length = 0;
	localStorage.clear();
});
afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("downloads manager", () => {
	test("groups the server page by series with the title returned for those ids", async () => {
		jobs = [job("job-1", "series-a"), job("job-2", null), job("job-3", "series-a")];
		const view = await renderPage();

		expect(view.getByRole("heading", { name: "Series A" })).toBeTruthy();
		expect(view.getByText("Without a series")).toBeTruthy();
		expect(view.getByText("2 downloads in this group")).toBeTruthy();
		expect(view.getAllByRole("checkbox")).toHaveLength(4);
	});

	test("selecting every job on the page sends one bounded per-item batch action", async () => {
		jobs = [job("job-1", "series-a"), job("job-2", "series-a")];
		const view = await renderPage();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("checkbox", { name: "Select all on this page" }));
			fireEvent.click(view.getByRole("button", { name: "Delete" }));
		});

		expect(batchCalls).toEqual([{ jobIds: ["job-1", "job-2"], action: "delete" }]);
	});

	test("changing page sends the new page with the sort parameters to the server", async () => {
		jobs = Array.from({ length: 25 }, (_, index) => job(`job-${index + 1}`, "series-a"));
		const view = await renderPage();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("button", { name: "Next" }));
		});

		expect(listParams.at(-1)).toEqual({ page: 2, limit: 25, sortBy: "createdAt", sortOrder: "desc" });
	});

	test("the Wi-Fi-only preference is stored on this device", async () => {
		jobs = [job("job-1", "series-a")];
		const view = await renderPage();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("switch", { name: "Wi-Fi only" }));
		});

		expect(localStorage.getItem("reelvault:web:downloads:wifiOnly")).toBe("true");
	});

	test("an empty server page renders the empty state", async () => {
		const view = await renderPage();

		expect(view.getByText("No prepared files")).toBeTruthy();
		expect(view.getByText(EMPTY_LIST_HINT)).toBeTruthy();
	});

	test("a failed list request renders the error state with a retry", async () => {
		failedList = true;
		const view = await renderPage();

		expect(view.getByText("Failed to fetch the download task list.")).toBeTruthy();
		expect(view.getByRole("button", { name: "Retry" })).toBeTruthy();
	});
});
