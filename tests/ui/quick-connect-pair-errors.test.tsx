import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "./register-dom";

/**
 * A failed status check on the quick-connect page does not leave the screen on "Waiting for authorization".
 * The error is shown with a retry, and retry checks the same code again at once.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the page.
ensureDom();
registerDomSuite();

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { ReelVaultError } = await import("@reelvault/sdk/client");
const { reelvault } = await import("@/client/client");
const { useQuickConnectPairing } = await import("@/pages/auth/quick-connect/hooks/use-quick-connect-pairing");
const { QuickConnectPairPanel } = await import("@/pages/auth/quick-connect/components/quick-connect-pair-panel");
const { m } = await import("@/paraglide/messages");

overwriteGetLocale(() => "en");

const CHECK_URL = "/v1/auth/quick-connect/check";
const WAITING_TEXT = "Waiting for authorization…";

/** The pairing wiring of the quick-connect page, without its router: the section links to the login page, so it is not rendered here. */
function PairingScreen() {
	const pairing = useQuickConnectPairing({ enabled: true, isUserLoading: false, hasUser: false, onSuccess: () => undefined });

	return (
		<QuickConnectPairPanel
			qrUrl=""
			pairCode={pairing.pairCode}
			pairExpiresAt={pairing.pairExpiresAt}
			isExpired={pairing.isExpired}
			isPending={pairing.isPending}
			error={pairing.error}
			errorTitle={m.auth_quick_connect_status_error()}
			onRetry={pairing.retry}
			codeLabel={m.auth_pairing_code_label()}
			pendingLabel={m.auth_generating_ellipsis()}
			placeholder={m.auth_pair_code_placeholder()}
		/>
	);
}

function renderScreen() {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			<PairingScreen />
		</QueryClientProvider>,
	);
}

/** The first status check fails with `status`; the checks after it report that the device is still waiting. */
async function expectErrorThenRetry(status: number, statusText: string, errorText: string, data: Record<string, string> = {}) {
	spyOn(reelvault.auth, "quickConnectInitiate").mockResolvedValue({ code: "AB1C-CD2X", secret: `secret-${status}`, expiresIn: 60 });
	const check = spyOn(reelvault.auth, "quickConnectCheck")
		.mockRejectedValueOnce(new ReelVaultError(status, statusText, data, CHECK_URL))
		.mockResolvedValue({ authenticated: false });
	const view = renderScreen();

	await view.findByText(errorText, undefined, { timeout: 6000 });
	expect(view.queryByText(WAITING_TEXT)).toBeNull();
	expect(check.mock.calls.length).toBe(1);

	fireEvent.click(view.getByRole("button", { name: "Try again" }));

	// A manual retry checks the same code at once, without waiting for the poll interval.
	expect(check.mock.calls.length).toBe(2);
	await view.findByText(WAITING_TEXT);
	expect(view.queryByText(errorText)).toBeNull();
}

afterEach(() => {
	cleanup();
	mock.restore();
});

describe("quick-connect pairing status errors", () => {
	test("a 429 on the status check shows the error and a retry, not the waiting line", async () => {
		await expectErrorThenRetry(429, "Too Many Requests", "Too many requests. Please try again later.");
	}, 10_000);

	test("a 403 on the status check shows the error and a retry, not the waiting line", async () => {
		await expectErrorThenRetry(403, "Forbidden", "Access denied.");
	}, 10_000);

	test("a network mismatch on the status check says the device must be on the same network", async () => {
		await expectErrorThenRetry(
			403,
			"Forbidden",
			"This device must be on the same network as the one that started the request. Connect to that network and try again.",
			{ code: "quick_connect.network_mismatch" },
		);
	}, 10_000);
});
