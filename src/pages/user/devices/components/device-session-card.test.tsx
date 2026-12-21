import { afterAll, afterEach, describe, expect, mock, test } from "bun:test";

import type { ActiveSession } from "@reelvault/sdk";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "@/test-utils/register-dom";

/**
 * Every session card repeats the same log-out action; the trigger names the
 * device it logs out and the confirmation title names it too. The confirm
 * button itself stays generic (the title already carries the device).
 */

overwriteGetLocale(() => "en");
ensureDom();

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { DeviceSessionCard } = await import("@/pages/user/devices/components/device-session-card");

// The confirmation content is a lazy chunk; warm it here so the first open is sync.
const { ConfirmAction } = await import("@/components/confirm-action");
const warmUp = render(
	<ConfirmAction trigger={<button type="button">Warm up</button>} title="Warm up" description="Warm up" onConfirm={() => undefined} />,
);
await warmUp.findByRole("button", { name: "Warm up" });
warmUp.unmount();

function session(id: string, userAgent: string | null): ActiveSession {
	return {
		id,
		ipAddress: "192.0.2.1",
		userAgent,
		createdAt: "2026-01-01T00:00:00.000Z",
		updatedAt: "2026-01-02T00:00:00.000Z",
		expiresAt: "2026-02-01T00:00:00.000Z",
		isCurrent: false,
	};
}

afterEach(() => cleanup());
afterAll(() => {
	mock.restore();
	unregisterDom();
});

describe("device session card log out", () => {
	test("the trigger and the dialog title name their device", async () => {
		const view = render(
			<>
				<DeviceSessionCard session={session("s1", "Phone Browser")} isRevoking={false} onRevoke={() => undefined} />
				<DeviceSessionCard session={session("s2", "Tablet Browser")} isRevoking={false} onRevoke={() => undefined} />
			</>,
		);

		expect(view.getByRole("button", { name: "Log out device Phone Browser" })).toBeTruthy();
		expect(view.getByRole("button", { name: "Log out device Tablet Browser" })).toBeTruthy();
		expect(view.queryByRole("button", { name: "Log out" })).toBeNull();
		expect(view.queryByRole("button", { name: "Log out device" })).toBeNull();

		fireEvent.click(view.getByRole("button", { name: "Log out device Phone Browser" }));

		const dialog = await view.findByRole("alertdialog", {}, { timeout: 5000 });
		expect(dialog.textContent).toContain("Log out device Phone Browser");
		expect(view.getByRole("heading", { name: "Log out device Phone Browser" })).toBeTruthy();
	});

	test("a session without a user agent is named by the unknown-device label", () => {
		const view = render(<DeviceSessionCard session={session("s3", null)} isRevoking={false} onRevoke={() => undefined} />);

		expect(view.getByRole("button", { name: "Log out device Unknown device" })).toBeTruthy();
	});
});
