import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "./register-dom";

/**
 * A status check that is already running when Try again is pressed is left to finish. The server hands an approval to
 * the first check that asks for it, so a check cancelled here would lose the session, and a second check would only
 * find the code gone.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the screen.
ensureDom();
registerDomSuite();

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { ReelVaultError } = await import("@reelvault/sdk/client");
const { reelvault } = await import("@/client/client");
const { useQuickConnectPairing } = await import("@/pages/auth/quick-connect/hooks/use-quick-connect-pairing");
const { QuickConnectPairPanel } = await import("@/pages/auth/quick-connect/components/quick-connect-pair-panel");
const { m } = await import("@/paraglide/messages");

overwriteGetLocale(() => "en");

const CHECK_URL = "/v1/auth/quick-connect/check";
const RATE_LIMITED_TEXT = "Too many requests. Please try again later.";

/** The pairing wiring of the sign-in screen, without its router. */
function PairingScreen({ onSuccess }: { onSuccess: () => void }) {
	const pairing = useQuickConnectPairing({ enabled: true, isUserLoading: false, hasUser: false, onSuccess });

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

/** A promise the test settles by hand. The executor runs at once, so the settle function is set before it is returned. */
function deferred<T>() {
	const settle: { resolve?: (value: T) => void } = {};
	const promise = new Promise<T>((resolve) => {
		settle.resolve = resolve;
	});

	return { promise, resolve: (value: T) => settle.resolve?.(value) };
}

afterEach(() => {
	cleanup();
	mock.restore();
});

describe("quick-connect Try again while a status check is running", () => {
	test("does not cancel the running check, which still approves the sign-in, and asks the server no second time", async () => {
		spyOn(reelvault.auth, "quickConnectInitiate").mockResolvedValue({ code: "AB2C-9FGH", secret: "secret-in-flight", expiresIn: 60 });
		const running = deferred<{ authenticated: boolean }>();
		const check = spyOn(reelvault.auth, "quickConnectCheck")
			.mockRejectedValueOnce(new ReelVaultError(429, "Too Many Requests", {}, CHECK_URL))
			.mockReturnValueOnce(running.promise)
			.mockResolvedValue({ authenticated: false });
		const onSuccess = mock(() => undefined);
		const view = render(
			<QueryClientProvider client={new QueryClient()}>
				<PairingScreen onSuccess={onSuccess} />
			</QueryClientProvider>,
		);

		// The first check waits one poll interval and is refused, so the error and Try again are shown.
		await view.findByText(RATE_LIMITED_TEXT, undefined, { timeout: 6000 });

		// The loop waits five seconds after a refusal. Its next check is then running, and the error is still on screen.
		await waitFor(() => expect(check.mock.calls.length).toBe(2), { timeout: 8000 });
		fireEvent.click(view.getByRole("button", { name: m.common_try_again() }));

		expect(check.mock.calls.length).toBe(2);

		// The approval arrives on the check that was already running: it is handled, not dropped.
		running.resolve({ authenticated: true });

		await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
		expect(check.mock.calls.length).toBe(2);
	}, 15_000);
});
