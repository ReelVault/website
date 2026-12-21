import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { subtitleDelayKeys } from "@/client/utils/query-keys";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";
import { translateByKey } from "@/utils/translate-error";

/** The delay control reads and writes only server-owned values; the optimistic cache is rolled back on failure. */

beforeAll(() => ensureDom());
overwriteGetLocale(() => "en");

const calls: Array<{ method: string; id: string; delayMs?: number }> = [];
let fileDelayMs = 500;
let seriesDelayMs = -1_000;
let failNextWrite = false;

await mockClientResource({
	me: {
		getMediaFilePreferences: (id: string) => {
			calls.push({ method: "getFile", id });

			return Promise.resolve({ mediaFileId: id, subtitleDelayMs: fileDelayMs });
		},
		getSeriesPreferences: (id: string) => {
			calls.push({ method: "getSeries", id });

			return Promise.resolve({ metadataId: id, subtitleDelayMs: seriesDelayMs });
		},
		updateMediaFilePreferences: (id: string, body: { subtitleDelayMs: number | null }) => {
			if (body.subtitleDelayMs === null) {
				calls.push({ method: "resetFile", id });
				// The file GET reports the effective delay, which falls back to the series.
				fileDelayMs = seriesDelayMs;

				return Promise.resolve({ mediaFileId: id, subtitleDelayMs: seriesDelayMs });
			}
			calls.push({ method: "setFile", id, delayMs: body.subtitleDelayMs });
			if (failNextWrite) return Promise.reject({ code: "playback.subtitle_delay_out_of_range", params: { min: -10000, max: 10000 } });
			fileDelayMs = body.subtitleDelayMs;

			return Promise.resolve({ mediaFileId: id, subtitleDelayMs: body.subtitleDelayMs });
		},
		updateSeriesPreferences: (id: string, body: { subtitleDelayMs: number | null }) => {
			if (body.subtitleDelayMs === null) {
				calls.push({ method: "resetSeries", id });
				seriesDelayMs = 0;

				return Promise.resolve({ metadataId: id, subtitleDelayMs: 0 });
			}
			calls.push({ method: "setSeries", id, delayMs: body.subtitleDelayMs });
			if (failNextWrite) return Promise.reject({ code: "playback.subtitle_delay_id_required" });
			seriesDelayMs = body.subtitleDelayMs;

			return Promise.resolve({ metadataId: id, subtitleDelayMs: body.subtitleDelayMs });
		},
	},
});

const toastErrors: Array<{ message: string; error: unknown }> = [];
await mock.module("@/utils/toast-utils", () => ({
	toastError: (message: string, error: unknown) => {
		toastErrors.push({ message, error });
	},
}));

const { act, cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { SubtitleDelayControl } = await import("@/pages/player/components/player-subtitle-delay-control");
const { useSubtitleDelay } = await import("@/client/hooks/use-subtitle-delay");

function wrapper({ children }: { children: ReactNode }) {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function StableQueryWrapper({ children, client }: { children: ReactNode; client: QueryClient }) {
	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** Stands in for the player controller's read of the same saved-delay source. */
function ControllerProbe() {
	const { fileDelayMs: savedDelayMs } = useSubtitleDelay("file-1");

	return <span data-file-delay>{savedDelayMs ?? "pending"}</span>;
}

beforeEach(() => {
	calls.length = 0;
	toastErrors.length = 0;
	fileDelayMs = 500;
	seriesDelayMs = -1_000;
	failNextWrite = false;
});

afterEach(cleanup);
afterAll(() => {
	overwriteGetLocale(() => "en");
	unregisterDom();
});

describe("subtitle delay control", () => {
	test("reads the server's effective delay for this file into the control", async () => {
		const view = render(<SubtitleDelayControl mediaFileId="file-1" metadataId="meta-1" />, { wrapper });

		await waitFor(() => expect(view.container.textContent).toContain("500 ms"));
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

		// The failed write must roll back to the saved value.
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
	});

	test("controller and settings control share one file-delay fetch through the same hook", async () => {
		// One stable QueryClient for the whole tree: the probe stands in for the
		// player controller (which reads the saved delay through useSubtitleDelay),
		// the control for the settings menu — both must observe one server read.
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

		const view = render(
			<StableQueryWrapper client={queryClient}>
				<ControllerProbe />
				<SubtitleDelayControl mediaFileId="file-1" metadataId="meta-1" />
			</StableQueryWrapper>,
		);

		await waitFor(() => expect(view.getByText("+0.5s (500 ms)")).toBeTruthy());
		expect(view.container.querySelector("[data-file-delay]")?.textContent).toBe("500");
		expect(calls.filter((call) => call.method === "getFile" && call.id === "file-1")).toHaveLength(1);
	});

	test("hides the series scope until a metadata id is known", async () => {
		const view = render(<SubtitleDelayControl mediaFileId="file-1" metadataId={null} />, { wrapper });
		await waitFor(() => expect(view.getByText("+0.5s (500 ms)")).toBeTruthy());

		expect(view.queryByRole("button", { name: "Whole series" })).toBeNull();
		expect(view.getByLabelText("Reset delay")).toBeTruthy();
	});

	test("a file-scope save writes the cache without revalidating the key it just wrote", async () => {
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
		const invalidations = spyOn(queryClient, "invalidateQueries");

		const view = render(
			<StableQueryWrapper client={queryClient}>
				<SubtitleDelayControl mediaFileId="file-1" metadataId="meta-1" />
			</StableQueryWrapper>,
		);

		await waitFor(() => expect(view.getByText("+0.5s (500 ms)")).toBeTruthy());
		invalidations.mockClear();
		fireEvent.click(view.getByRole("button", { name: "+0.5s" }));

		await waitFor(() => expect(calls.some((call) => call.method === "setFile" && call.delayMs === 1_000)).toBe(true));
		await waitFor(() => expect(view.container.querySelector("[data-subtitle-delay-control]")?.getAttribute("aria-busy")).toBe("false"));
		expect(view.getByText("+1s (1000 ms)")).toBeTruthy();
		expect(invalidations.mock.calls).toHaveLength(0);
		expect(calls.filter((call) => call.method === "getFile")).toHaveLength(1);
	});

	test("a series-scope save revalidates only the file key, not the series key it just wrote", async () => {
		const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
		const invalidations = spyOn(queryClient, "invalidateQueries");

		const view = render(
			<StableQueryWrapper client={queryClient}>
				<SubtitleDelayControl mediaFileId="file-1" metadataId="meta-1" />
			</StableQueryWrapper>,
		);

		await waitFor(() => expect(view.getByText("+0.5s (500 ms)")).toBeTruthy());
		fireEvent.click(view.getByRole("button", { name: "Whole series" }));
		await waitFor(() => expect(view.getByText("-1s (-1000 ms)")).toBeTruthy());
		invalidations.mockClear();
		fireEvent.click(view.getByRole("button", { name: "+0.5s" }));

		await waitFor(() =>
			expect(calls.some((call) => call.method === "setSeries" && call.id === "meta-1" && call.delayMs === -500)).toBe(true),
		);
		await waitFor(() => expect(view.container.querySelector("[data-subtitle-delay-control]")?.getAttribute("aria-busy")).toBe("false"));
		expect(view.getByText("-0.5s (-500 ms)")).toBeTruthy();
		expect(invalidations.mock.calls).toHaveLength(1);
		expect(invalidations.mock.calls[0]?.[0]).toEqual({ queryKey: subtitleDelayKeys.file("file-1") });
		expect(calls.filter((call) => call.method === "getSeries")).toHaveLength(1);
		expect(calls.filter((call) => call.method === "getFile")).toHaveLength(2);
	});
});
