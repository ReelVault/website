import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import type { DownloadsListItem } from "@reelvault/sdk/client";
import { cloneElement, type ReactElement, type ReactNode, useState, useSyncExternalStore } from "react";

import type { DownloadBulkAction, DownloadsListParams } from "@/client/hooks/use-downloads";
import type { DownloadBatchFailure } from "@/client/utils/download-batch";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockRouter } from "@/test-utils/test-harness";
import { type DownloadsPageSearch, downloadsPageSearchValidator } from "@/types/search-params";

/** The server pages and describes the list; the page only renders it and forwards selections. */

overwriteGetLocale(() => "en");
ensureDom();

// The testing library reads the document when it loads, so import it after ensureDom.
const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");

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
		actions: {
			delete: { allowed: true },
			refresh: status === "failed" ? { allowed: true } : { allowed: false, code: "permission.denied" },
			cancel: status === "processing" ? { allowed: true } : { allowed: false, code: "permission.denied" },
		},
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
/** Whether the list query holds no data at all (cold failure) instead of cached rows. */
let listMissing = false;
let pageInfo = { page: 1, total: 0, totalPages: 1, hasMore: false };
let batchFailures: DownloadBatchFailure[] = [];
let batchRejects = false;
const listParams: DownloadsListParams[] = [];
const batchCalls: Array<{ jobIds: string[]; action: DownloadBulkAction }> = [];
const deleteCalls: string[] = [];
let retryPendingFor: string | undefined;
let pinPendingFor: string | undefined;
/** When set, the delete/bulk mocks return a promise the test resolves by hand. */
let gateDeletes = false;
let gateBulk = false;
let deleteGateResolve: (() => void) | undefined;
let bulkGateResolve: (() => void) | undefined;
/** What the dialog's onConfirm returned when the mock confirm button was clicked. */
let lastConfirmResult: unknown;

await mock.module("@/client/hooks/use-downloads", () => ({
	defaultDownloadsListParams: { page: 1, limit: 25, sortBy: "createdAt", sortOrder: "desc" },
	useUserDownloads: (params: DownloadsListParams) => {
		listParams.push(params);

		return { data: listMissing ? undefined : jobs, isLoading: false, isError: failedList, error: new Error("boom"), refetch: mock() };
	},
	useUserDownloadsPageInfo: () => ({ data: pageInfo }),
	useUserDownloadQuota: () => ({ data: { usedBytes: 10, maxBytes: 100 } }),
	useAutoDeletePreview: () => ({ data: { count: 0, retentionDays: 14 }, isLoading: false, isError: false }),
	useSetDownloadPinned: () => ({
		isPending: pinPendingFor !== undefined,
		variables: pinPendingFor === undefined ? undefined : { jobId: pinPendingFor, pinned: true },
		mutateAsync: mock(() => Promise.resolve({ success: true as const, pinned: true })),
	}),
	useSmartDownloadPlan: () => ({ data: undefined, isLoading: false, isError: false, error: undefined, refetch: mock() }),
	useQueueSmartDownloads: () => ({ isPending: false, mutateAsync: mock(() => Promise.resolve()) }),
	useDeleteDownload: () => ({
		mutateAsync: (jobId: string) => {
			deleteCalls.push(jobId);
			if (gateDeletes)
				return new Promise<void>((resolve) => {
					deleteGateResolve = resolve;
				});

			return Promise.resolve();
		},
		isPending: false,
	}),
	useRetryDownload: () => ({
		mutateAsync: mock(() => Promise.resolve()),
		isPending: retryPendingFor !== undefined,
		variables: retryPendingFor,
	}),
	useDownloadBulkAction: () => ({
		isPending: false,
		mutateAsync: (payload: { jobIds: string[]; action: DownloadBulkAction }) => {
			batchCalls.push(payload);
			if (batchRejects) return Promise.reject(new Error("boom"));
			if (gateBulk)
				return new Promise<{ succeeded: string[]; failed: string[]; failures: DownloadBatchFailure[] }>((resolve) => {
					bulkGateResolve = () => resolve({ succeeded: payload.jobIds, failed: [], failures: batchFailures });
				});

			return Promise.resolve({ succeeded: payload.jobIds, failed: [], failures: batchFailures });
		},
	}),
	getDownloadFileUrl: (jobId: string) => `/downloads/${jobId}/file`,
}));

interface ConfirmProps {
	trigger: ReactElement<{ onClick?: () => void }>;
	onConfirm: () => unknown;
	confirmLabel?: string;
	title?: string;
	description?: ReactNode;
}

function MockConfirmAction({ confirmLabel, description, onConfirm, title, trigger }: ConfirmProps) {
	const [open, setOpen] = useState(false);

	return (
		<div>
			{cloneElement(trigger, { onClick: () => setOpen(true) })}
			{open ? (
				<div>
					<span>{title}</span>
					<span>{description}</span>
					<button type="button" onClick={() => setOpen(false)}>
						Cancel
					</button>
					<button
						type="button"
						onClick={() => {
							setOpen(false);
							lastConfirmResult = onConfirm();
						}}
					>
						{confirmLabel ?? "Confirm"}
					</button>
				</div>
			) : null}
		</div>
	);
}

await mock.module("@/client/hooks/use-viewer", () => ({
	useViewer: () => ({ capabilities: { downloads: true } }),
}));
await mock.module("@/components/confirm-action", () => ({ ConfirmAction: MockConfirmAction }));

// The page keeps its view in the route search; this store plays the router:
// navigate applies the search updater through the real validator and notifies
// the subscribers, so an external change (Back/Forward) is just setSearch.
let currentSearch: DownloadsPageSearch = {};
const searchListeners = new Set<() => void>();
function setSearch(next: DownloadsPageSearch) {
	currentSearch = downloadsPageSearchValidator({ ...next });
	for (const listener of searchListeners) listener();
}
const navigate = mock((options: { search: ((previous: DownloadsPageSearch) => DownloadsPageSearch) | DownloadsPageSearch }) => {
	const next = typeof options.search === "function" ? options.search(currentSearch) : options.search;
	setSearch(next);

	return Promise.resolve();
});
function useSearchMock() {
	return useSyncExternalStore(
		(listener) => {
			searchListeners.add(listener);

			return () => {
				searchListeners.delete(listener);
			};
		},
		() => currentSearch,
	);
}

await mockRouter({ useNavigate: () => navigate, useSearch: useSearchMock });

const EMPTY_LIST_HINT = /No downloads queued yet/;
const SERIES_A_NAME = /Series A/;
const BULK_DELETE_CONFIRMATION = /2 selected The buffered MP4/;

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
	listMissing = false;
	pageInfo = { page: 1, total: 0, totalPages: 1, hasMore: false };
	batchFailures = [];
	batchRejects = false;
	listParams.length = 0;
	batchCalls.length = 0;
	deleteCalls.length = 0;
	retryPendingFor = undefined;
	pinPendingFor = undefined;
	gateDeletes = false;
	gateBulk = false;
	deleteGateResolve = undefined;
	bulkGateResolve = undefined;
	lastConfirmResult = undefined;
	currentSearch = {};
	searchListeners.clear();
	navigate.mockClear();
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

	test("select all on this page reports a partial selection as indeterminate", async () => {
		jobs = [job("job-1", "series-a"), job("job-2", "series-a")];
		const view = await renderPage();

		const selectAll = view.getByRole("checkbox", { name: "Select all on this page" }) as HTMLInputElement;
		expect(selectAll.checked).toBe(false);
		expect(selectAll.indeterminate).toBe(false);

		const jobCheckbox = view.getAllByRole("checkbox", { name: SERIES_A_NAME })[0] as HTMLInputElement;
		await act(async () => {
			await Promise.resolve();
			fireEvent.click(jobCheckbox);
		});

		expect(selectAll.checked).toBe(false);
		expect(selectAll.indeterminate).toBe(true);

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(selectAll);
		});

		expect(selectAll.checked).toBe(true);
		expect(selectAll.indeterminate).toBe(false);
	});

	test("selecting every job on the page sends one bulk action payload after confirming the delete", async () => {
		jobs = [job("job-1", "series-a"), job("job-2", "series-a")];
		const view = await renderPage();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("checkbox", { name: "Select all on this page" }));
			fireEvent.click(view.getByRole("button", { name: "Delete" }));
		});

		// The delete waits for the confirmation dialog and names the count.
		expect(batchCalls).toEqual([]);
		expect(view.getByText(BULK_DELETE_CONFIRMATION)).toBeTruthy();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("button", { name: "Delete file" }));
		});

		expect(batchCalls).toEqual([{ jobIds: ["job-1", "job-2"], action: "delete" }]);
	});

	test("cancelling the bulk-delete confirmation sends nothing", async () => {
		jobs = [job("job-1", "series-a"), job("job-2", "series-a")];
		const view = await renderPage();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("checkbox", { name: "Select all on this page" }));
			fireEvent.click(view.getByRole("button", { name: "Delete" }));
		});

		// The bulk Cancel control comes first in the DOM; the dialog's is last.
		const cancelButtons = view.getAllByRole("button", { name: "Cancel" });
		const dialogCancel = cancelButtons.at(-1);
		if (!dialogCancel) throw new Error("no confirmation cancel button");

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(dialogCancel);
		});

		expect(batchCalls).toEqual([]);
	});

	test("deleting a failed job waits for the confirmation dialog", async () => {
		jobs = [job("job-1", "series-a", "failed"), job("job-2", null, "failed")];
		const view = await renderPage();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getAllByRole("button", { name: "Delete entry" })[0] as HTMLElement);
		});

		expect(deleteCalls).toEqual([]);

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("button", { name: "Delete file" }));
		});

		expect(deleteCalls).toEqual(["job-1"]);
	});

	test("the card delete dialog's onConfirm returns the delete promise, settling only after the mutation", async () => {
		jobs = [job("job-1", "series-a", "failed")];
		gateDeletes = true;
		const view = await renderPage();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("button", { name: "Delete entry" }));
		});
		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("button", { name: "Delete file" }));
		});

		expect(deleteCalls).toEqual(["job-1"]);
		expect(lastConfirmResult).toBeInstanceOf(Promise);
		let settled = false;
		const confirmPromise = lastConfirmResult as Promise<void>;
		const confirmSettled = (async () => {
			await confirmPromise;
			settled = true;
		})();
		await act(async () => {
			await Promise.resolve();
			await Promise.resolve();
		});
		// The real ConfirmAction awaits this promise before closing, so the
		// dialog (and its pending state) must survive until the mutation does.
		expect(settled).toBe(false);

		await act(async () => {
			deleteGateResolve?.();
			await Promise.resolve();
		});
		await confirmSettled;
		expect(settled).toBe(true);
	});

	test("the bulk delete dialog's onConfirm returns the bulk promise, settling only after the mutation", async () => {
		jobs = [job("job-1", "series-a")];
		gateBulk = true;
		const view = await renderPage();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("checkbox", { name: "Select all on this page" }));
			fireEvent.click(view.getByRole("button", { name: "Delete" }));
		});
		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("button", { name: "Delete file" }));
		});

		expect(batchCalls).toEqual([{ jobIds: ["job-1"], action: "delete" }]);
		expect(lastConfirmResult).toBeInstanceOf(Promise);
		let settled = false;
		const confirmPromise = lastConfirmResult as Promise<void>;
		const confirmSettled = (async () => {
			await confirmPromise;
			settled = true;
		})();
		await act(async () => {
			await Promise.resolve();
			await Promise.resolve();
		});
		expect(settled).toBe(false);

		await act(async () => {
			bulkGateResolve?.();
			await Promise.resolve();
		});
		await confirmSettled;
		expect(settled).toBe(true);
	});

	test("changing page clears the selection instead of carrying it to the next page", async () => {
		jobs = [job("job-1", "series-a"), job("job-2", null)];
		pageInfo = { page: 1, total: 90, totalPages: 4, hasMore: true };
		const view = await renderPage();
		const checkbox = view.getByRole("checkbox", { name: "Select download: Series A" }) as HTMLInputElement;

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(checkbox);
		});
		expect(checkbox.checked).toBe(true);
		expect(view.getByText("1 selected")).toBeTruthy();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("button", { name: "Go to next page" }));
		});

		expect(listParams.at(-1)?.page).toBe(2);
		expect(checkbox.checked).toBe(false);
		expect(view.getByText("0 selected")).toBeTruthy();
	});

	test("a pending retry disables only that job's retry button", async () => {
		jobs = [job("job-1", "series-a", "failed"), job("job-2", null, "failed")];
		retryPendingFor = "job-1";
		const view = await renderPage();

		// Bulk Retry is first in the DOM, then one card button per failed job.
		const retryButtons = view.getAllByRole("button", { name: "Retry" }) as HTMLButtonElement[];

		expect(retryButtons[1]?.disabled).toBe(true);
		expect(retryButtons[2]?.disabled).toBe(false);
	});

	test("a pending pin disables only that job's pin button", async () => {
		jobs = [job("job-1", "series-a"), job("job-2", null)];
		pinPendingFor = "job-1";
		const view = await renderPage();

		const pendingPinButton = view.getByRole("button", { name: "Pin download Series A" }) as HTMLButtonElement;
		const idlePinButton = view.getByRole("button", { name: "Pin download Loose episode" }) as HTMLButtonElement;

		expect(pendingPinButton.disabled).toBe(true);
		expect(idlePinButton.disabled).toBe(false);
		expect(view.queryByRole("button", { name: "Pin download" })).toBeNull();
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

	test("changing page clears the bulk failure alert of the previous view", async () => {
		jobs = [job("job-1", "series-a", "processing")];
		pageInfo = { page: 1, total: 90, totalPages: 4, hasMore: true };
		batchFailures = [{ id: "job-1", code: "download.cancel_unavailable" }];
		const view = await renderPage();
		const cancelButton = view.getAllByRole("button", { name: "Cancel" })[0];
		if (!cancelButton) throw new Error("no bulk cancel button");

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("checkbox", { name: "Select download: Series A" }));
			fireEvent.click(cancelButton);
		});
		expect(view.getByRole("alert").textContent).toContain("Series A");

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("button", { name: "Go to next page" }));
		});

		expect(view.queryByRole("alert")).toBeNull();
	});

	test("a bulk action finishing after a view change does not resurrect its failures or clear the new selection", async () => {
		jobs = [job("job-1", "series-a", "processing")];
		pageInfo = { page: 1, total: 90, totalPages: 4, hasMore: true };
		batchFailures = [{ id: "job-1", code: "download.cancel_unavailable" }];
		gateBulk = true;
		const view = await renderPage();
		const cancelButton = view.getAllByRole("button", { name: "Cancel" })[0];
		if (!cancelButton) throw new Error("no bulk cancel button");

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("checkbox", { name: "Select download: Series A" }));
			fireEvent.click(cancelButton);
		});
		expect(batchCalls).toEqual([{ jobIds: ["job-1"], action: "cancel" }]);

		// While the action is pending the user moves to the next page and
		// selects a job there; the stale completion must leave both alone.
		// The page change is a navigation round-trip, so it settles first.
		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("button", { name: "Go to next page" }));
		});
		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("checkbox", { name: "Select download: Series A" }));
		});
		expect(view.getByText("1 selected")).toBeTruthy();

		await act(async () => {
			bulkGateResolve?.();
			await Promise.resolve();
			await Promise.resolve();
		});

		expect(view.queryByRole("alert")).toBeNull();
		expect(view.getByText("1 selected")).toBeTruthy();
		const checkbox = view.getByRole("checkbox", { name: "Select download: Series A" }) as HTMLInputElement;
		expect(checkbox.checked).toBe(true);
	});

	test("a failing next bulk action does not resurrect the previous action's failures", async () => {
		jobs = [job("job-1", "series-a", "processing")];
		batchFailures = [{ id: "job-1", code: "download.cancel_unavailable" }];
		const view = await renderPage();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("checkbox", { name: "Select download: Series A" }));
			fireEvent.click(view.getAllByRole("button", { name: "Cancel" })[0] as HTMLElement);
		});
		expect(view.getByRole("alert").textContent).toContain("Series A");

		batchRejects = true;

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("checkbox", { name: "Select download: Series A" }));
			fireEvent.click(view.getAllByRole("button", { name: "Cancel" })[0] as HTMLElement);
		});

		expect(view.queryByRole("alert")).toBeNull();
	});

	test("changing page sends the server's next page with the sort parameters", async () => {
		jobs = Array.from({ length: 25 }, (_, index) => job(`job-${index + 1}`, "series-a"));
		pageInfo = { page: 1, total: 90, totalPages: 4, hasMore: true };
		const view = await renderPage();

		expect(view.getByLabelText("Page 1 of 4")).toBeTruthy();
		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("button", { name: "Go to next page" }));
		});

		expect(listParams.at(-1)).toEqual({ page: 2, limit: 25, sortBy: "createdAt", sortOrder: "desc" });
	});

	test("a deep link reads its filters, sort and page into the list request", async () => {
		currentSearch = { q: "pilot", status: "failed", type: "series", sortBy: "title", sortOrder: "asc", page: 3 };
		jobs = [job("job-1", "series-a", "failed")];
		await renderPage();

		expect(listParams.at(-1)).toEqual({
			q: "pilot",
			status: "failed",
			type: "series",
			sortBy: "title",
			sortOrder: "asc",
			page: 3,
			limit: 25,
		});
	});

	test("typing writes the settled search to the URL and returns to the first page", async () => {
		jobs = [job("job-1", "series-a")];
		pageInfo = { page: 2, total: 90, totalPages: 4, hasMore: true };
		currentSearch = { page: 2 };
		const view = await renderPage();

		act(() => {
			fireEvent.change(view.getByRole("textbox", { name: "Search downloads" }), { target: { value: "pilot" } });
		});

		await waitFor(() => expect(currentSearch).toEqual({ q: "pilot" }));
		expect(listParams.at(-1)?.q).toBe("pilot");
		expect(listParams.at(-1)?.page).toBe(1);
	});

	test("an external URL change (Back/Forward) drops the selection too", async () => {
		jobs = [job("job-1", "series-a"), job("job-2", null)];
		const view = await renderPage();
		const checkbox = view.getByRole("checkbox", { name: "Select download: Series A" }) as HTMLInputElement;

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(checkbox);
		});
		expect(checkbox.checked).toBe(true);

		await act(async () => {
			setSearch({ page: 2 });
			await Promise.resolve();
		});

		expect(view.getByText("0 selected")).toBeTruthy();
		expect((view.getByRole("checkbox", { name: "Select download: Series A" }) as HTMLInputElement).checked).toBe(false);
	});

	test("renders an accessible search field for the server's q parameter", async () => {
		jobs = [job("job-1", "series-a")];
		const view = await renderPage();

		expect(view.getByRole("textbox", { name: "Search downloads" })).toBeTruthy();
	});

	test("an empty server page renders the empty state", async () => {
		const view = await renderPage();

		expect(view.getByText("No prepared files")).toBeTruthy();
		expect(view.getByText(EMPTY_LIST_HINT)).toBeTruthy();
	});

	test("a search with no matching downloads offers a clear-search action", async () => {
		setSearch({ q: "nothing" });
		const view = await renderPage();

		expect(view.getByText("No downloads match this search.")).toBeTruthy();
		const clearButtons = view.getAllByRole("button", { name: "Clear search" });
		fireEvent.click(clearButtons[clearButtons.length - 1] as HTMLButtonElement);
		await act(async () => {
			await Promise.resolve();
		});

		expect(view.getByText("No prepared files")).toBeTruthy();
	});

	test("a failed list request renders the error state with a retry", async () => {
		failedList = true;
		listMissing = true;
		const view = await renderPage();

		expect(view.getByText("Could not fetch the download task list.")).toBeTruthy();
		expect(view.getByRole("button", { name: "Retry" })).toBeTruthy();
	});

	test("a failed refetch keeps the cached downloads instead of replacing them with the error", async () => {
		jobs = [job("job-a", "series-a")];
		failedList = true;
		const view = await renderPage();

		expect(view.getAllByText("Series A").length).toBeGreaterThan(0);
		expect(view.queryByText("Could not fetch the download task list.")).toBeNull();
		expect(view.getByRole("checkbox", { name: SERIES_A_NAME })).toBeTruthy();
	});
});
