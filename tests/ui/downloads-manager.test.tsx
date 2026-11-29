import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import type { DownloadBulkAction, DownloadsListItem } from "@reelvault/sdk/client";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import type { ReactNode } from "react";
import type { DownloadsListParams } from "@/client/hooks/use-downloads";
import type { DownloadBatchFailure } from "@/client/utils/download-batch";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/** The server pages and describes the list; the page only renders it and forwards selections. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

function job(id: string, metadataId: string | null, status: DownloadsListItem["status"] = "completed"): DownloadsListItem {
	let title = "Loose episode";
	if (metadataId === "series-a") title = "Series A";
	else if (metadataId === "series-b") title = "Series B";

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
		type: "series",
		mediaType: "tv_show",
		title,
		seasonNumber: 1,
		episodeNumber: 4,
		episodeTitle: "Pilot",
	};
}

let jobs: DownloadsListItem[] = [];
let failedList = false;
let pageInfo = { page: 1, total: 0, totalPages: 1, hasMore: false };
let batchFailures: DownloadBatchFailure[] = [];
const listParams: DownloadsListParams[] = [];
const batchCalls: Array<{ jobIds: string[]; action: DownloadBulkAction }> = [];

await mock.module("@/client/hooks/use-downloads", () => ({
	useUserDownloads: (params: DownloadsListParams) => {
		listParams.push(params);

		return { data: jobs, isLoading: false, isError: failedList, error: new Error("boom"), refetch: mock() };
	},
	useUserDownloadsPageInfo: () => ({ data: pageInfo }),
	useUserDownloadQuota: () => ({ data: { usedBytes: 10, maxBytes: 100 } }),
	useAutoDeletePreview: () => ({ data: { count: 0, retentionDays: 14 }, isLoading: false, isError: false }),
	useSetDownloadPinned: () => ({
		isPending: false,
		mutateAsync: mock(() => Promise.resolve({ success: true as const, pinned: true })),
	}),
	useSmartDownloadPlan: () => ({ data: undefined, isLoading: false, isError: false, error: undefined, refetch: mock() }),
	useQueueSmartDownloads: () => ({ isPending: false, mutateAsync: mock(() => Promise.resolve()) }),
	useDeleteDownload: () => ({ mutateAsync: mock(() => Promise.resolve()), isPending: false }),
	useRetryDownload: () => ({ mutateAsync: mock(() => Promise.resolve()), isPending: false }),
	useDownloadBulkAction: () => ({
		isPending: false,
		mutateAsync: (payload: { jobIds: string[]; action: DownloadBulkAction }) => {
			batchCalls.push(payload);

			return Promise.resolve({ succeeded: payload.jobIds, failed: [], failures: batchFailures });
		},
	}),
	getDownloadFileUrl: (jobId: string) => `/downloads/${jobId}/file`,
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
	pageInfo = { page: 1, total: 0, totalPages: 1, hasMore: false };
	batchFailures = [];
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
	test("groups the server page using the returned display titles", async () => {
		jobs = [job("job-1", "series-a"), job("job-2", null), job("job-3", "series-a")];
		const view = await renderPage();

		expect(view.getAllByRole("heading", { name: "Series A" })[0]?.textContent).toBe("Series A");
		expect(view.getAllByRole("heading", { name: "Loose episode" })[0]?.textContent).toBe("Loose episode");
		expect(view.getByText("2 downloads in this group")).toBeTruthy();
		expect(view.getAllByRole("checkbox")).toHaveLength(4);
	});

	test("selecting every job on the page sends one bulk action payload", async () => {
		jobs = [job("job-1", "series-a"), job("job-2", "series-a")];
		const view = await renderPage();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("checkbox", { name: "Select all on this page" }));
			fireEvent.click(view.getByRole("button", { name: "Delete" }));
		});

		expect(batchCalls).toEqual([{ jobIds: ["job-1", "job-2"], action: "delete" }]);
	});

	test("renders the server's failure codes for a partial bulk action", async () => {
		jobs = [job("job-1", "series-a", "processing")];
		batchFailures = [{ id: "job-1", code: "download.cancel_unavailable" }];
		const view = await renderPage();
		const cancelButton = view.getAllByRole("button", { name: "Cancel" })[0];
		if (!cancelButton) throw new Error("no bulk cancel button");

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("checkbox", { name: "Select download: Series A" }));
			fireEvent.click(cancelButton);
		});

		expect(batchCalls).toEqual([{ jobIds: ["job-1"], action: "cancel" }]);
		expect(view.getByRole("alert").textContent).toContain("This download is no longer running.");
	});

	test("changing page sends the server's next page with the sort parameters", async () => {
		jobs = Array.from({ length: 25 }, (_, index) => job(`job-${index + 1}`, "series-a"));
		pageInfo = { page: 1, total: 90, totalPages: 4, hasMore: true };
		const view = await renderPage();

		expect(view.getByText("Page 1 of 4")).toBeTruthy();
		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("button", { name: "Next" }));
		});

		expect(listParams.at(-1)).toEqual({ page: 2, limit: 25, sortBy: "createdAt", sortOrder: "desc", q: undefined });
	});

	test("renders an accessible search field for the server's q parameter", async () => {
		jobs = [job("job-1", "series-a")];
		const view = await renderPage();

		expect(view.getByRole("textbox", { name: "Search downloads" })).toBeTruthy();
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
