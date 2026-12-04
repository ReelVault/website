import { afterAll, afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, unregisterDom } from "./register-dom";

/**
 * A pairing code on the sign-in page stops working at its expiry. Then the page says so, offers a new code,
 * and stops asking the server about an authorization that can no longer arrive.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the page.
ensureDom();

const { act, cleanup, render } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { ReelVaultError } = await import("@reelvault/sdk/client");
const { reelvault } = await import("@/client/client");
const { QuickConnectPairView } = await import("@/pages/auth/login/components/quick-connect-pair-view");

overwriteGetLocale(() => "en");

const EXPIRED_TEXT = "This code has expired.";
const CHECK_URL = "/v1/auth/quick-connect/check";

function renderPairView() {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			<QuickConnectPairView onAuthenticated={() => undefined} onSwitchToRedeem={() => undefined} />
		</QueryClientProvider>,
	);
}

function wait(ms: number): Promise<void> {
	return new Promise((resolve) => {
		setTimeout(resolve, ms);
	});
}

afterEach(() => {
	cleanup();
	mock.restore();
});

afterAll(async () => {
	// React may still have one scheduled task for the last unmount; it has to run before the DOM globals are removed.
	await act(async () => {
		await wait(50);
	});
	unregisterDom();
});

// Each case waits for real timers (a 2 s code plus 3 s of observation), past Bun's 5 s default.
describe("sign-in pairing code expiry", () => {
	test("an expired code says so and is not asked about again", async () => {
		spyOn(reelvault.auth, "quickConnectInitiate").mockResolvedValue({ code: "AB1C-CD2X", secret: "secret-1", expiresIn: 2 });
		const check = spyOn(reelvault.auth, "quickConnectCheck").mockResolvedValue({ authenticated: false });
		const view = renderPairView();

		await view.findByText(EXPIRED_TEXT, undefined, { timeout: 6000 });
		const callsAtExpiry = check.mock.calls.length;
		await act(async () => {
			await wait(3000);
		});

		expect(check.mock.calls.length).toBe(callsAtExpiry);
		expect(view.queryByText("Waiting for authorization…")).toBeNull();
	}, 10_000);

	test("a code that is still valid keeps being checked", async () => {
		spyOn(reelvault.auth, "quickConnectInitiate").mockResolvedValue({ code: "AB1C-CD2X", secret: "secret-2", expiresIn: 60 });
		const check = spyOn(reelvault.auth, "quickConnectCheck").mockResolvedValue({ authenticated: false });
		const view = renderPairView();

		await view.findByText("AB1C-CD2X");
		await act(async () => {
			await wait(3000);
		});

		expect(check.mock.calls.length).toBeGreaterThan(0);
		expect(view.queryByText(EXPIRED_TEXT)).toBeNull();
	}, 10_000);

	test("a code the server no longer knows is expired and is not asked about again", async () => {
		spyOn(reelvault.auth, "quickConnectInitiate").mockResolvedValue({ code: "AB1C-CD2X", secret: "secret-3", expiresIn: 60 });
		const check = spyOn(reelvault.auth, "quickConnectCheck").mockRejectedValue(new ReelVaultError(404, "Not Found", {}, CHECK_URL));
		const view = renderPairView();

		await view.findByText(EXPIRED_TEXT, undefined, { timeout: 6000 });
		await act(async () => {
			await wait(3000);
		});

		expect(check.mock.calls.length).toBe(1);
		expect(view.queryByText("Waiting for authorization…")).toBeNull();
	}, 10_000);
});
