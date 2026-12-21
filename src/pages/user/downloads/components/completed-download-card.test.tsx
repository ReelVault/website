import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import type { DownloadsListItem } from "@reelvault/sdk/client";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import type { ReactNode } from "react";

import { detach } from "@/lib/detach";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Pin state and the cleanup count come from the server; the UI only renders and sends the decision. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

let preview: { count: number; retentionDays: number } | undefined;
let previewFailed = false;
const pinCalls: Array<{ jobId: string; pinned: boolean }> = [];

await mock.module("@/client/hooks/use-downloads", () => ({
	useAutoDeletePreview: () => ({ data: preview, isLoading: false, isError: previewFailed }),
	useSetDownloadPinned: () => ({
		isPending: false,
		mutateAsync: (payload: { jobId: string; pinned: boolean }) => {
			pinCalls.push(payload);

			return Promise.resolve({ success: true as const, pinned: payload.pinned });
		},
	}),
	getDownloadFileUrl: (jobId: string) => `/downloads/${jobId}/file`,
}));

function MockConfirmAction({ trigger }: { trigger: ReactNode }) {
	return trigger;
}

await mock.module("@/components/confirm-action", () => ({ ConfirmAction: MockConfirmAction }));

const { useSetDownloadPinned } = await import("@/client/hooks/use-downloads");
const { CompletedDownloadCard } = await import("@/pages/user/downloads/components/completed-download-card");

function PinnedCard({ job }: { job: DownloadsListItem }) {
	const pinMutation = useSetDownloadPinned();

	const togglePin = async (jobId: string, pinned: boolean) => {
		try {
			await pinMutation.mutateAsync({ jobId, pinned });
		} catch {
			// The hook reports the failure.
		}
	};

	return <CompletedDownloadCard job={job} onDelete={() => undefined} onTogglePin={(jobId, pinned) => detach(togglePin(jobId, pinned))} />;
}

function completedJob(pinned: boolean): DownloadsListItem {
	return {
		id: "job-1",
		mediaFileId: "file-1",
		metadataId: "series-a",
		quality: "720p-mobile",
		status: "completed",
		progressPercent: 100,
		sizeBytes: 2048,
		fileName: "episode.mp4",
		downloadUrl: "/v1/downloads/job-1/file",
		errorCode: null,
		createdAt: "2026-11-01T10:00:00.000Z",
		updatedAt: "2026-11-01T11:00:00.000Z",
		pinned,
		type: "series",
		mediaType: "tv_show",
		title: "Series A",
		seasonNumber: 1,
		episodeNumber: 4,
		episodeTitle: "Pilot",
	};
}

beforeEach(() => {
	preview = { count: 0, retentionDays: 14 };
	previewFailed = false;
	pinCalls.length = 0;
});
afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("pinning a download", () => {
	test("sends the pin decision with the job id", async () => {
		let view: ReturnType<typeof render> | undefined;

		await act(async () => {
			await Promise.resolve();
			view = render(<PinnedCard job={completedJob(false)} />);
		});

		await act(async () => {
			await Promise.resolve();
			fireEvent.click((view as ReturnType<typeof render>).getByRole("button", { name: "Pin download Series A" }));
		});

		expect(pinCalls).toEqual([{ jobId: "job-1", pinned: true }]);
	});

	test("shows the pinned state from the server and offers unpin", async () => {
		const pinnedCalls: Array<{ jobId: string; pinned: boolean }> = [];
		let view: ReturnType<typeof render> | undefined;

		await act(async () => {
			await Promise.resolve();
			view = render(
				<CompletedDownloadCard
					job={completedJob(true)}
					onDelete={() => undefined}
					onTogglePin={(jobId, pinned) => pinnedCalls.push({ jobId, pinned })}
				/>,
			);
		});

		expect((view as ReturnType<typeof render>).getByText("Pinned")).toBeTruthy();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click((view as ReturnType<typeof render>).getByRole("button", { name: "Unpin download Series A" }));
		});

		expect(pinnedCalls).toEqual([{ jobId: "job-1", pinned: false }]);
	});
});

describe("completed download card accessible names", () => {
	test("pin, download and delete actions are named by the job title, not generically", async () => {
		let view: ReturnType<typeof render> | undefined;

		await act(async () => {
			await Promise.resolve();
			view = render(<CompletedDownloadCard job={completedJob(false)} onDelete={() => undefined} onTogglePin={() => undefined} />);
		});

		const rendered = view as ReturnType<typeof render>;
		expect(rendered.getByRole("button", { name: "Pin download Series A" })).toBeTruthy();
		expect(rendered.getByRole("link", { name: "Download MP4 file Series A" })).toBeTruthy();
		expect(rendered.getByRole("button", { name: "Delete download Series A" })).toBeTruthy();
		expect(rendered.queryByRole("button", { name: "Pin download" })).toBeNull();
		expect(rendered.queryByRole("link", { name: "Download the MP4 file" })).toBeNull();
		expect(rendered.queryByRole("button", { name: "Delete file from server storage" })).toBeNull();
	});
});
