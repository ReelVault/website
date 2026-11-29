import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { translateByKey } from "@/utils/translate-error";
import { withOverrides } from "./client-mock";
import { ensureDom, unregisterDom } from "./register-dom";

/** The delay control reads and writes only server-owned values; the optimistic cache is rolled back on failure. */

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

const calls: Array<{ method: string; id: string; delayMs?: number }> = [];
let fileDelayMs = 500;
let seriesDelayMs = -1_000;
let failNextWrite = false;
let pendingFileRead: {
	promise: Promise<{ mediaFileId: string; subtitleDelayMs: number }>;
	resolve: (value: { mediaFileId: string; subtitleDelayMs: number }) => void;
} | null = null;

const realClient = await import("@/client/client");
await mock.module("@/client/client", () => ({
	...realClient,
	reelvault: withOverrides(realClient.reelvault, {
		me: withOverrides(realClient.reelvault.me, {
			getMediaFileSubtitleDelay: (id: string) => {
				calls.push({ method: "getFile", id });
				if (pendingFileRead) return pendingFileRead.promise;

				return Promise.resolve({ mediaFileId: id, subtitleDelayMs: fileDelayMs });
			},
			getSeriesSubtitleDelay: (id: string) => {
				calls.push({ method: "getSeries", id });

				return Promise.resolve({ metadataId: id, subtitleDelayMs: seriesDelayMs });
			},
			setMediaFileSubtitleDelay: (id: string, delayMs: number) => {
				calls.push({ method: "setFile", id, delayMs });
				if (failNextWrite) return Promise.reject({ code: "playback.subtitle_delay_out_of_range", params: { min: -10000, max: 10000 } });
				fileDelayMs = delayMs;

				return Promise.resolve({ mediaFileId: id, subtitleDelayMs: delayMs });
			},
			resetMediaFileSubtitleDelay: (id: string) => {
				calls.push({ method: "resetFile", id });
				// The file GET reports the effective delay, which falls back to the series.
				fileDelayMs = seriesDelayMs;

				return Promise.resolve({ mediaFileId: id, subtitleDelayMs: seriesDelayMs });
			},
			setSeriesSubtitleDelay: (id: string, delayMs: number) => {
				calls.push({ method: "setSeries", id, delayMs });
				if (failNextWrite) return Promise.reject({ code: "playback.subtitle_delay_id_required" });
				seriesDelayMs = delayMs;

				return Promise.resolve({ metadataId: id, subtitleDelayMs: delayMs });
			},
			resetSeriesSubtitleDelay: (id: string) => {
				calls.push({ method: "resetSeries", id });
				seriesDelayMs = 0;

				return Promise.resolve({ metadataId: id, subtitleDelayMs: 0 });
			},
		}),
	}),
}));

const toastErrors: Array<{ message: string; error: unknown }> = [];
await mock.module("@/utils/toast-utils", () => ({
	toastError: (message: string, error: unknown) => {
		toastErrors.push({ message, error });
	},
}));

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { SubtitleDelayControl } = await import("@/pages/player/components/player-subtitle-delay-control");

function wrapper({ children }: { children: ReactNode }) {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
	calls.length = 0;
	toastErrors.length = 0;
	fileDelayMs = 500;
	seriesDelayMs = -1_000;
	failNextWrite = false;
	pendingFileRead = null;
});

afterEach(cleanup);
afterAll(() => {
	overwriteGetLocale(() => "en");
	unregisterDom();
});

describe("subtitle delay control", () => {
	test("shows the server's effective delay in seconds and milliseconds", async () => {
		const view = render(<SubtitleDelayControl mediaFileId="file-1" metadataId="meta-1" />, { wrapper });

		await waitFor(() => expect(view.getByText("+0.5s (500 ms)")).toBeTruthy());
		expect(calls.some((call) => call.method === "getFile" && call.id === "file-1")).toBe(true);
	});

	test("steps the current file delay by half a second", async () => {
		const view = render(<SubtitleDelayControl mediaFileId="file-1" metadataId="meta-1" />, { wrapper });
		await waitFor(() => expect(view.getByText("+0.5s (500 ms)")).toBeTruthy());

		fireEvent.click(view.getByRole("button", { name: "+0.5s" }));

		await waitFor(() => expect(calls.some((call) => call.method === "setFile" && call.delayMs === 1_000)).toBe(true));
		await waitFor(() => expect(view.getByText("+1s (1000 ms)")).toBeTruthy());
	});

	test("applies the same step to the whole series when that scope is selected", async () => {
		const view = render(<SubtitleDelayControl mediaFileId="file-1" metadataId="meta-1" />, { wrapper });
		await waitFor(() => expect(view.getByText("+0.5s (500 ms)")).toBeTruthy());

		fireEvent.click(view.getByRole("button", { name: "Whole series" }));
		await waitFor(() => expect(view.getByText("-1s (-1000 ms)")).toBeTruthy());
		fireEvent.click(view.getByRole("button", { name: "+0.5s" }));

		await waitFor(() =>
			expect(calls.some((call) => call.method === "setSeries" && call.id === "meta-1" && call.delayMs === -500)).toBe(true),
		);
		await waitFor(() => expect(view.getByText("-0.5s (-500 ms)")).toBeTruthy());
	});

	test("resets the file override through the file endpoint", async () => {
		const view = render(<SubtitleDelayControl mediaFileId="file-1" metadataId="meta-1" />, { wrapper });
		await waitFor(() => expect(view.getByText("+0.5s (500 ms)")).toBeTruthy());

		fireEvent.click(view.getByRole("button", { name: "Reset delay" }));

		await waitFor(() => expect(calls.some((call) => call.method === "resetFile" && call.id === "file-1")).toBe(true));
		await waitFor(() => expect(view.getByText("-1s (-1000 ms)")).toBeTruthy());
	});

	test("restores the saved value and reports the server error when a save fails", async () => {
		const view = render(<SubtitleDelayControl mediaFileId="file-1" metadataId="meta-1" />, { wrapper });
		await waitFor(() => expect(view.getByText("+0.5s (500 ms)")).toBeTruthy());

		// Hold the validating refetch so the only value change after the failure is the rollback itself.
		pendingFileRead = Promise.withResolvers<{ mediaFileId: string; subtitleDelayMs: number }>();
		failNextWrite = true;
		act(() => {
			fireEvent.click(view.getByRole("button", { name: "+0.5s" }));
		});

		await waitFor(() => expect(toastErrors).toHaveLength(1));
		expect(toastErrors[0]?.message).toBe("Could not save the subtitle delay.");
		expect(view.getByText("+0.5s (500 ms)")).toBeTruthy();
		expect(translateByKey("playback.subtitle_delay_out_of_range", { min: -10000, max: 10000 })).toBe(
			"Subtitle delay must be between -10000 and 10000 ms.",
		);
		pendingFileRead.resolve({ mediaFileId: "file-1", subtitleDelayMs: 500 });
		pendingFileRead = null;
	});

	test("hides the series scope until a metadata id is known", async () => {
		const view = render(<SubtitleDelayControl mediaFileId="file-1" metadataId={null} />, { wrapper });
		await waitFor(() => expect(view.getByText("+0.5s (500 ms)")).toBeTruthy());

		expect(view.queryByRole("button", { name: "Whole series" })).toBeNull();
		expect(view.getByLabelText("Reset delay")).toBeTruthy();
	});
});
