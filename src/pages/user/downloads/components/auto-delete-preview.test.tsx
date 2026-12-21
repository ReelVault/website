import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import { act, cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Pin state and the cleanup count come from the server; the UI only renders and sends the decision. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

let preview: { count: number; retentionDays: number } | undefined;
let previewLoading = false;
let previewFailed = false;
const pinCalls: Array<{ jobId: string; pinned: boolean }> = [];

await mock.module("@/client/hooks/use-downloads", () => ({
	useAutoDeletePreview: () => ({ data: preview, isLoading: previewLoading, isError: previewFailed }),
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

const DELAY_NOTE = /watched more than 14 days ago are removed by the daily sweep/;
const OFF_NOTE = /Automatic cleanup is off/;
const SWEEP_NOTE = /daily sweep/;

const { AutoDeletePreviewSection } = await import("@/pages/user/downloads/components/auto-delete-preview");

async function renderPreview() {
	let view: ReturnType<typeof render> | undefined;

	await act(async () => {
		await Promise.resolve();
		view = render(<AutoDeletePreviewSection />);
	});

	return view as ReturnType<typeof render>;
}

beforeEach(() => {
	preview = { count: 0, retentionDays: 14 };
	previewLoading = false;
	previewFailed = false;
	pinCalls.length = 0;
});
afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("auto-delete preview", () => {
	test("renders the server's count and explains the configured delay", async () => {
		preview = { count: 3, retentionDays: 14 };
		const view = await renderPreview();

		expect(view.getByText("Downloads the cleanup would remove now: 3")).toBeTruthy();
		expect(view.getByText(DELAY_NOTE)).toBeTruthy();
	});

	test("renders a zero count without deleting anything locally", async () => {
		const view = await renderPreview();

		expect(view.getByText("Downloads the cleanup would remove now: 0")).toBeTruthy();
		expect(pinCalls).toEqual([]);
	});

	test("explains that the cleanup is off when the server reports 0 days", async () => {
		preview = { count: 0, retentionDays: 0 };
		const view = await renderPreview();

		expect(
			view.getByText("Automatic cleanup is off (0 days), so nothing is removed automatically. Pinned downloads are kept."),
		).toBeTruthy();
	});

	test("shows an unavailable state when the preview request fails", async () => {
		preview = undefined;
		previewFailed = true;
		const view = await renderPreview();

		expect(view.getByText("The cleanup preview is unavailable right now.")).toBeTruthy();
	});

	test("a failed refetch keeps the cached count and delay note", async () => {
		preview = { count: 3, retentionDays: 14 };
		previewFailed = true;
		const view = await renderPreview();

		expect(view.getByText("Downloads the cleanup would remove now: 3")).toBeTruthy();
		expect(view.queryByText("The cleanup preview is unavailable right now.")).toBeNull();
	});

	test("a failed request with no data does not claim the cleanup is off", async () => {
		preview = undefined;
		previewFailed = true;
		const view = await renderPreview();

		expect(view.getByText("The cleanup preview is unavailable right now.")).toBeTruthy();
		expect(view.queryByText(OFF_NOTE)).toBeNull();
	});

	test("while the preview loads, the note does not claim the cleanup is off", async () => {
		preview = undefined;
		previewLoading = true;
		const view = await renderPreview();

		expect(view.queryByText(OFF_NOTE)).toBeNull();
		expect(view.queryByText(SWEEP_NOTE)).toBeNull();
	});
});
