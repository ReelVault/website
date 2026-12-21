import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";

import type { SmartDownloadPlan } from "@reelvault/sdk/client";
import { act, cleanup, fireEvent, render } from "@testing-library/react";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** The server plans and orders the FIFO window; the UI renders it and forwards the start decision. */

overwriteGetLocale(() => "en");
beforeAll(() => ensureDom());

let plan: SmartDownloadPlan | undefined;
let planFailed = false;
let serverDownloadsEnabled = true;
/** Whether the section asked the plan query to run; the server refuses the plan while downloads are off. */
let planQueryEnabled: boolean | undefined;
const queueCalls: Array<{ metadataId: string; quality?: string; limit?: number }> = [];

await mock.module("@/client/hooks/use-viewer", () => ({
	useViewer: () => ({ capabilities: { downloads: serverDownloadsEnabled } }),
}));

await mock.module("@/client/hooks/use-downloads", () => ({
	useSmartDownloadPlan: (_metadataId: string, _limit?: number, enabled = true) => {
		planQueryEnabled = enabled;

		return {
			data: plan,
			isLoading: false,
			isError: planFailed,
			error: { code: "test_unknown_code" },
			refetch: mock(),
		};
	},
	useQueueSmartDownloads: () => ({
		isPending: false,
		mutateAsync: (payload: { metadataId: string; quality?: string; limit?: number }) => {
			queueCalls.push(payload);

			return Promise.resolve({ plan, results: [] });
		},
	}),
}));

const { SmartDownloadsSection } = await import("@/components/smart-downloads-section");

function examplePlan(overrides: Partial<SmartDownloadPlan> = {}): SmartDownloadPlan {
	return {
		metadataId: "series-a",
		total: 13,
		downloaded: 3,
		remaining: 10,
		progress: "3/13",
		queue: [
			{ episodeId: "ep-1", mediaFileId: "file-1", seasonNumber: 1, episodeNumber: 4 },
			{ episodeId: "ep-2", mediaFileId: "file-2", seasonNumber: 1, episodeNumber: 5 },
		],
		...overrides,
	};
}

async function renderSection() {
	let view: ReturnType<typeof render> | undefined;

	await act(async () => {
		await Promise.resolve();
		view = render(<SmartDownloadsSection metadataId="series-a" />);
	});

	return view as ReturnType<typeof render>;
}

beforeEach(() => {
	plan = examplePlan();
	planFailed = false;
	serverDownloadsEnabled = true;
	planQueryEnabled = undefined;
	queueCalls.length = 0;
});
afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("smart downloads section", () => {
	test("renders server progress, the ordered next episodes and the quality/window display", async () => {
		const view = await renderSection();

		expect(view.getByText("Progress: 3/13 — 3 of 13 downloaded")).toBeTruthy();
		expect(view.getByText("S1 · E4")).toBeTruthy();
		expect(view.getByText("S1 · E5")).toBeTruthy();
		expect(view.getByLabelText("Download quality")).toBeTruthy();
		expect(view.getByLabelText("Episodes per window").textContent).toContain("3 episodes");
	});

	test("requests no smart plan and renders nothing while the server has downloads turned off", async () => {
		serverDownloadsEnabled = false;
		const view = await renderSection();

		expect(planQueryEnabled).toBe(false);
		expect(view.container.textContent).toBe("");
	});

	test("starts the server's plan with the selected quality and window", async () => {
		const view = await renderSection();

		await act(async () => {
			await Promise.resolve();
			fireEvent.click(view.getByRole("button", { name: "Continue smart downloads" }));
		});

		expect(queueCalls).toEqual([{ metadataId: "series-a", quality: "720p-mobile", limit: 3 }]);
	});

	test("offers start rather than continue when nothing is downloaded yet", async () => {
		plan = examplePlan({ downloaded: 0, progress: "0/13" });
		const view = await renderSection();

		expect(view.getByRole("button", { name: "Start smart downloads" })).toBeTruthy();
	});

	test("renders the already-complete empty state without a start action", async () => {
		plan = examplePlan({ queue: [], remaining: 0 });
		const view = await renderSection();

		expect(view.getByText("Everything is downloaded")).toBeTruthy();
		expect(view.queryByRole("button", { name: "Continue smart downloads" })).toBeNull();
	});

	test("renders the no-episodes empty state", async () => {
		plan = examplePlan({ queue: [], total: 0, downloaded: 0, remaining: 0, progress: "0/0" });
		const view = await renderSection();

		expect(view.getByText("No episodes available")).toBeTruthy();
	});

	test("shows an error with a retry when the plan request fails", async () => {
		plan = undefined;
		planFailed = true;
		const view = await renderSection();

		expect(view.getByRole("alert").textContent).toContain("The smart download plan could not be loaded.");
		expect(view.getByRole("button", { name: "Retry preview" })).toBeTruthy();
	});

	test("a failed refetch keeps the cached plan and its start action", async () => {
		plan = examplePlan();
		planFailed = true;
		const view = await renderSection();

		expect(view.queryByRole("alert")).toBeNull();
		expect(view.getByRole("button", { name: "Continue smart downloads" })).toBeTruthy();
	});
});
