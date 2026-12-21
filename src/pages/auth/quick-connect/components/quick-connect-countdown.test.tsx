import { afterEach, describe, expect, mock, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The countdown of a quick-connect code reports its expiry once, when the time runs out, and then stops its timer.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the countdown.
ensureDom();
registerDomSuite();

const { act, cleanup, render } = await import("@testing-library/react");
const { QuickConnectCountdown } = await import("@/pages/auth/quick-connect/components/quick-connect-countdown");

overwriteGetLocale(() => "en");

function wait(ms: number): Promise<void> {
	return new Promise((resolve) => {
		setTimeout(resolve, ms);
	});
}

afterEach(() => {
	cleanup();
});

describe("quick-connect countdown", () => {
	test("counts down, reports the expiry once when the time runs out, and then stops its timer", async () => {
		const expire = mock(() => undefined);
		render(<QuickConnectCountdown expiresAt={Date.now() + 2500} onExpire={expire} />);

		// Two seconds are left at mount, so the expiry is not reported yet.
		expect(expire.mock.calls.length).toBe(0);

		await act(async () => {
			await wait(3500);
		});

		// The expiry came at about two seconds. A timer that kept running would have reported it again at three.
		expect(expire.mock.calls.length).toBe(1);
	}, 10_000);

	test("a code that has already run out is reported at once, and no timer is left running", async () => {
		const expire = mock(() => undefined);
		render(<QuickConnectCountdown expiresAt={Date.now() - 1} onExpire={expire} />);

		expect(expire.mock.calls.length).toBe(1);

		await act(async () => {
			await wait(1200);
		});

		expect(expire.mock.calls.length).toBe(1);
	}, 10_000);
});
