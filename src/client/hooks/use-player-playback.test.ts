import { afterAll, afterEach, describe, expect, mock, spyOn, test } from "bun:test";

import type { TranscodeProgressResponse } from "@reelvault/sdk";
import { createElement, type ReactNode } from "react";

import { m } from "@/paraglide/messages";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";
import { toast } from "@/utils/toast-facade";

/**
 * The player says once when a transcode that was running in it has finished. The notice follows the
 * poll's own stop: a completed encode and a coverage of 99% both end the poll.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the page.
ensureDom();

const subtitleFailure = new Error("offline");
await mockClientResource({
	subtitles: {
		lookup: () => Promise.reject(subtitleFailure),
		downloadFromProvider: () => Promise.reject(subtitleFailure),
	},
});

const toastErrors: Array<{ message: string; error: unknown }> = [];
await mock.module("@/utils/toast-utils", () => ({
	toastError: (message: string, error: unknown) => {
		toastErrors.push({ message, error });
	},
}));

const { cleanup, render, renderHook, act } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { TRANSCODE_POLL_INTERVAL_MS, transcodePollInterval, useSubtitleDownload, useSubtitleSearch, useTranscodeFinishedNotice } =
	await import("@/client/hooks/use-player-playback");

overwriteGetLocale(() => "en");

function progress(overrides: Partial<TranscodeProgressResponse> = {}): TranscodeProgressResponse {
	return {
		sessionId: "session-1",
		mediaFileId: "file-1",
		state: "transcoding",
		active: true,
		segmentDuration: 4,
		segments: 10,
		transcodedSeconds: 40,
		transcodedUntil: 40,
		duration: 600,
		remainingSeconds: 560,
		progressPercent: 6.7,
		ranges: [{ startTime: 0, endTime: 40, startSegment: 0, endSegment: 9, segmentCount: 10 }],
		...overrides,
	};
}

describe("transcode poll interval", () => {
	test("keeps polling while transcoding is under way", () => {
		expect(transcodePollInterval(undefined)).toBe(TRANSCODE_POLL_INTERVAL_MS);
		expect(transcodePollInterval(progress())).toBe(TRANSCODE_POLL_INTERVAL_MS);
	});

	test("keeps polling for pending/inactive sessions — ffmpeg may just not have spawned yet", () => {
		expect(transcodePollInterval(progress({ state: "pending", active: false, ranges: [] }))).toBe(TRANSCODE_POLL_INTERVAL_MS);
	});

	test("stops only when the encode finished (99% tolerance)", () => {
		expect(transcodePollInterval(progress({ state: "completed", progressPercent: 100 }))).toBe(false);
		expect(transcodePollInterval(progress({ progressPercent: 99 }))).toBe(false);
		expect(transcodePollInterval(progress({ progressPercent: 98.9 }))).toBe(TRANSCODE_POLL_INTERVAL_MS);
		expect(transcodePollInterval(progress({ transcodedUntil: 594.1 }))).toBe(false); // 99.02% coverage
		expect(transcodePollInterval(progress({ transcodedUntil: 593 }))).toBe(TRANSCODE_POLL_INTERVAL_MS); // 98.8%
	});

	test("does not divide by a missing duration", () => {
		expect(transcodePollInterval(progress({ duration: null, progressPercent: null }))).toBe(TRANSCODE_POLL_INTERVAL_MS);
	});
});

const finished = progress({ state: "completed", progressPercent: 100, transcodedUntil: 600, remainingSeconds: 0 });

function Probe({ data }: { data: TranscodeProgressResponse | undefined }) {
	useTranscodeFinishedNotice(data);

	return null;
}

function watchNotices() {
	return spyOn(toast, "success").mockImplementation(() => undefined);
}

afterEach(() => {
	cleanup();
	mock.restore();
	toastErrors.length = 0;
});

describe("transcode-finished-notice", () => {
	describe("transcode finished notice", () => {
		test("a transcode that finishes while the player is open says so once", () => {
			const notices = watchNotices();
			const view = render(createElement(Probe, { data: progress() }));

			view.rerender(createElement(Probe, { data: finished }));
			view.rerender(createElement(Probe, { data: { ...finished } }));

			expect(notices).toHaveBeenCalledTimes(1);
			expect(notices).toHaveBeenCalledWith("Preparation finished");
		});

		test("a title that was already finished when the player opened stays silent", () => {
			const notices = watchNotices();
			const view = render(createElement(Probe, { data: finished }));

			view.rerender(createElement(Probe, { data: { ...finished } }));

			expect(notices).not.toHaveBeenCalled();
		});

		test("the poll's 99% stop counts as finished", () => {
			const notices = watchNotices();
			const view = render(createElement(Probe, { data: progress({ progressPercent: 50 }) }));

			view.rerender(createElement(Probe, { data: progress({ progressPercent: 99.2, transcodedUntil: 595 }) }));

			expect(notices).toHaveBeenCalledTimes(1);
		});

		test("a seek that restarts the encode announces the finished window as well", () => {
			const notices = watchNotices();
			const view = render(createElement(Probe, { data: progress({ progressPercent: 50 }) }));

			view.rerender(createElement(Probe, { data: finished }));
			// A server seek clears the cached progress to pending; the restarted encode then runs and finishes.
			view.rerender(
				createElement(Probe, { data: progress({ state: "pending", active: false, progressPercent: 0, transcodedUntil: 0, ranges: [] }) }),
			);
			view.rerender(createElement(Probe, { data: progress({ progressPercent: 30 }) }));
			view.rerender(createElement(Probe, { data: finished }));

			expect(notices).toHaveBeenCalledTimes(2);
		});

		test("nothing is said while the encode is still running", () => {
			const notices = watchNotices();
			const view = render(createElement(Probe, { data: undefined }));

			view.rerender(createElement(Probe, { data: progress({ state: "pending", active: false, ranges: [] }) }));
			view.rerender(createElement(Probe, { data: progress({ progressPercent: 40 }) }));

			expect(notices).not.toHaveBeenCalled();
		});
	});
});

function makeClient() {
	return new QueryClient({ defaultOptions: { mutations: { retry: false } } });
}

describe("subtitle mutations", () => {
	test("a failed subtitle search reports the failure once", async () => {
		const queryClient = makeClient();
		function wrapper({ children }: { children: ReactNode }) {
			return createElement(QueryClientProvider, { client: queryClient }, children);
		}
		const view = renderHook(() => useSubtitleSearch("file-1", "en"), { wrapper });

		await act(async () => {
			await view.result.current.mutateAsync().catch(() => null);
		});

		expect(toastErrors).toHaveLength(1);
		expect(toastErrors[0]?.message).toBe(m.player_subtitle_search_failed());
		expect(toastErrors[0]?.error).toBe(subtitleFailure);
	});

	test("a failed subtitle download reports the failure once and does not select a subtitle", async () => {
		const queryClient = makeClient();
		function wrapper({ children }: { children: ReactNode }) {
			return createElement(QueryClientProvider, { client: queryClient }, children);
		}
		let downloadedId: string | undefined;
		const view = renderHook(
			() =>
				useSubtitleDownload("file-1", (subtitleId) => {
					downloadedId = subtitleId;
				}),
			{ wrapper },
		);

		await act(async () => {
			await view.result.current.mutateAsync({ providerId: "provider-1", subtitleId: "sub-1" }).catch(() => null);
		});

		expect(downloadedId).toBeUndefined();
		expect(toastErrors).toHaveLength(1);
		expect(toastErrors[0]?.message).toBe(m.player_subtitles_download_failed());
		expect(toastErrors[0]?.error).toBe(subtitleFailure);
	});
});

afterAll(() => {
	unregisterDom();
});
