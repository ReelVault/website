import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { AdminLiveStreamItem } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/** Stream controls keep accessible names when their labels collapse below the sm breakpoint. */

ensureDom();
overwriteGetLocale(() => "en");

// The real ConfirmAction lazy-loads its dialog stack; the trigger button under test is what matters here.
await mock.module("@/components/confirm-action", () => ({
	ConfirmAction: ({ trigger }: { trigger: React.ReactNode }) => trigger,
}));

const { cleanup, render } = await import("@testing-library/react");
const { LiveStreamCardControls } = await import("@/pages/admin/_components/live-activity/live-stream-card-controls");

afterEach(cleanup);

afterAll(() => {
	unregisterDom();
});

const stream = { sessionId: "session-1", title: "A title", profileName: "Ada" } as unknown as AdminLiveStreamItem;

describe("LiveStreamCardControls accessible names", () => {
	test("all five controls are named by the stream's profile and title", () => {
		const view = render(
			<LiveStreamCardControls
				stream={stream}
				onTerminate={() => Promise.resolve()}
				onOpenDetails={() => undefined}
				onDownloadLog={() => undefined}
				onSendCommand={() => undefined}
				isPending={false}
				isTerminating={false}
			/>,
		);

		for (const name of [
			"Pause stream for Ada: A title",
			"Resume stream for Ada: A title",
			"Stream details for Ada: A title",
			"Download log of stream for Ada: A title",
			"Stop stream for Ada: A title",
		]) {
			const button = view.getByRole("button", { name });
			expect(button.getAttribute("aria-label")).toBe(name);
		}

		expect(view.queryByRole("button", { name: "Paused" })).toBeNull();
		expect(view.queryByRole("button", { name: "Details" })).toBeNull();
		expect(view.queryByRole("button", { name: "Resume" })).toBeNull();
		expect(view.queryByRole("button", { name: "Stop" })).toBeNull();
	});
});
