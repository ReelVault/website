import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";
import type { AdminLiveStreamItem } from "@reelvault/sdk";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Every stream card carries its own selection checkbox; the bulk stop action
 * is destructive, so each checkbox is named by the profile and title it acts
 * on, not by one generic label shared by the whole grid.
 */

ensureDom();
overwriteGetLocale(() => "en");

const activeStreams = [
	{ sessionId: "session-ada", profileName: "Ada", title: "Pilot" },
	{ sessionId: "session-ben", profileName: "Ben", title: "Finale" },
] as unknown as AdminLiveStreamItem[];

await mock.module("@/client/hooks/use-admin-live-activity", () => ({
	useAdminLiveActivity: () => ({
		data: { activeStreams, activeDevices: [], canSafelyUpdate: true, warning: null },
		isLoading: false,
	}),
	useTerminateLiveStream: () => ({ isPending: false, mutateAsync: () => Promise.resolve() }),
	useTerminateLiveStreams: () => ({ isPending: false, mutateAsync: () => Promise.resolve() }),
}));
await mock.module("./live-activity/live-stream-card", () => ({ LiveStreamCard: () => null }));
await mock.module("./live-activity/ended-sessions-list", () => ({ EndedSessionsList: () => null }));
await mock.module("./live-activity/live-maintenance-banner", () => ({ LiveMaintenanceBanner: () => null }));
await mock.module("./live-activity/active-device-card", () => ({ ActiveDeviceCard: () => null }));

const { cleanup, render } = await import("@testing-library/react");
const { AdminLiveActivitySection } = await import("./admin-live-activity-section");

afterEach(cleanup);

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
});
