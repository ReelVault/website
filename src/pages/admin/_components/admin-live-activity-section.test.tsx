import { afterAll, afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";

import type { AdminLiveStreamItem } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";
import { mockClientResource } from "@/test-utils/test-harness";

/**
 * Every stream card carries its own selection checkbox; the bulk stop action
 * is destructive, so each checkbox is named by the profile and title it acts
 * on, not by one generic label shared by the whole grid. A failed live read
 * must read as an error with a retry — never as the "safe to update" empty
 * state — and the select-all checkbox must report a partial selection.
 */

ensureDom();
overwriteGetLocale(() => "en");

const activeStreams = [
	{ sessionId: "session-ada", profileName: "Ada", title: "Pilot" },
	{ sessionId: "session-ben", profileName: "Ben", title: "Finale" },
] as unknown as AdminLiveStreamItem[];

let liveFailed = false;
let refetchCalls = 0;

await mock.module("@/client/hooks/use-admin-live-activity", () => ({
	useAdminLiveActivity: () =>
		liveFailed
			? {
					data: undefined,
					isLoading: false,
					isError: true,
					error: new Error("live fetch failed"),
					refetch: () => {
						refetchCalls++;

						return Promise.resolve();
					},
				}
			: {
					data: { activeStreams, activeDevices: [], canSafelyUpdate: true, warning: null },
					isLoading: false,
					isError: false,
					error: null,
					refetch: () => Promise.resolve(),
				},
	useTerminateLiveStream: () => ({ isPending: false, mutateAsync: () => Promise.resolve() }),
	useTerminateLiveStreams: () => ({ isPending: false, mutateAsync: () => Promise.resolve() }),
}));
const liveLogUrlCalls: string[] = [];
await mockClientResource({
	admin: {
		logs: {
			getLiveSessionLogUrl: (sessionId: string) => {
				liveLogUrlCalls.push(sessionId);

				return `https://api.example/v1/admin/live-activity/${sessionId}/log`;
			},
		},
	},
});

function TestLiveStreamCard({ onDownloadLog }: { onDownloadLog: (sessionId: string) => void }) {
	return (
		<button type="button" onClick={() => onDownloadLog("session-ada")}>
			Download session log
		</button>
	);
}

await mock.module("./live-activity/live-stream-card", () => ({ LiveStreamCard: TestLiveStreamCard }));
await mock.module("./live-activity/ended-sessions-list", () => ({ EndedSessionsList: () => null }));
await mock.module("./live-activity/live-maintenance-banner", () => ({ LiveMaintenanceBanner: () => null }));
await mock.module("./live-activity/active-device-card", () => ({ ActiveDeviceCard: () => null }));

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { AdminLiveActivitySection } = await import("./admin-live-activity-section");

const openedWindows: Array<{ url?: string; target?: string; features?: string }> = [];
let openSpy: { mockRestore: () => void } | undefined;

beforeEach(() => {
	liveFailed = false;
	refetchCalls = 0;
	liveLogUrlCalls.length = 0;
	openedWindows.length = 0;
	openSpy = spyOn(window, "open").mockImplementation(((url?: string, target?: string, features?: string) => {
		openedWindows.push({ url, target, features });

		return null;
	}) as typeof window.open);
});
afterEach(() => {
	openSpy?.mockRestore();
	cleanup();
});

afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("AdminLiveActivitySection stream selection checkboxes", () => {
	test("each checkbox is named by its profile and title, not by a generic label", () => {
		const view = render(<AdminLiveActivitySection />);

		expect(view.getByRole("checkbox", { name: "Select stream for Ada: Pilot" })).toBeTruthy();
		expect(view.getByRole("checkbox", { name: "Select stream for Ben: Finale" })).toBeTruthy();
		expect(view.queryByRole("checkbox", { name: "Select stream" })).toBeNull();
	});

	test("select all reports a partial selection as indeterminate, not as unchecked", () => {
		const view = render(<AdminLiveActivitySection />);
		const selectAll = view.getByRole("checkbox", { name: "Select all" }) as HTMLInputElement;

		expect(selectAll.checked).toBe(false);
		expect(selectAll.indeterminate).toBe(false);

		fireEvent.click(view.getByRole("checkbox", { name: "Select stream for Ada: Pilot" }));

		expect(selectAll.checked).toBe(false);
		expect(selectAll.indeterminate).toBe(true);

		fireEvent.click(view.getByRole("checkbox", { name: "Select stream for Ben: Finale" }));

		expect(selectAll.checked).toBe(true);
		expect(selectAll.indeterminate).toBe(false);
	});
});

describe("AdminLiveActivitySection session log download", () => {
	test("opens the SDK live-session log URL in a new tab", () => {
		const view = render(<AdminLiveActivitySection />);

		fireEvent.click(view.getAllByRole("button", { name: "Download session log" })[0] as HTMLElement);

		expect(liveLogUrlCalls).toEqual(["session-ada"]);
		expect(openedWindows).toEqual([
			{ url: "https://api.example/v1/admin/live-activity/session-ada/log", target: "_blank", features: "noopener,noreferrer" },
		]);
	});
});

describe("AdminLiveActivitySection failed read", () => {
	test("a failed live read shows an error with a retry, never the safe-to-restart empty state", async () => {
		liveFailed = true;
		const view = render(<AdminLiveActivitySection />);

		expect(view.getByText("Could not fetch live activity")).toBeTruthy();
		expect(view.queryByText("No one is watching anything right now.")).toBeNull();
		expect(view.queryByText("No active playbacks right now")).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		await waitFor(() => expect(refetchCalls).toBe(1));
	});
});
