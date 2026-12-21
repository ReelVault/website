import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The pairing panel shared by the sign-in and quick-connect screens. Its QR and pairing code are named for screen
 * readers, its status is one live region that holds only the status badge, and a failed status check shows the
 * translated message for its error, in Polish too, never the SDK's English text.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the panel.
ensureDom();
registerDomSuite();

const { cleanup, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { NetworkError } = await import("@reelvault/sdk/client");
const { reelvault } = await import("@/client/client");
const { useQuickConnectPairing } = await import("@/pages/auth/quick-connect/hooks/use-quick-connect-pairing");
const { QuickConnectPairPanel } = await import("@/pages/auth/quick-connect/components/quick-connect-pair-panel");
const { m } = await import("@/paraglide/messages");
const { toast } = await import("@/utils/toast-facade");

overwriteGetLocale(() => "en");

const CODE = "AB2C-9FGH";
const CHECK_URL = "/v1/auth/quick-connect/check";
const INITIATE_URL = "/v1/auth/quick-connect/initiate";
const RAW_THROWN_VALUE = /raw-thrown-value/;

interface PanelState {
	pairCode: string;
	pairExpiresAt: number;
	isExpired: boolean;
	error: Error | null;
}

/** The panel with a QR for the code, as the quick-connect screen draws it. */
function renderPanel({ pairCode, pairExpiresAt, isExpired, error }: PanelState) {
	return render(
		<QuickConnectPairPanel
			qrUrl={`https://reelvault.test/quick-connect#code=${CODE}`}
			pairCode={pairCode}
			pairExpiresAt={pairExpiresAt}
			isExpired={isExpired}
			isPending={false}
			error={error}
			errorTitle={m.auth_quick_connect_status_error()}
			codeLabel={m.auth_pairing_code_label()}
			pendingLabel={m.auth_generating_ellipsis()}
			placeholder={m.auth_pair_code_placeholder()}
		/>,
	);
}

/** The pairing wiring of the quick-connect screen, without its router. The QR is left out, so no code image is drawn. */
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

function renderPairingScreen() {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			<PairingScreen />
		</QueryClientProvider>,
	);
}

afterEach(() => {
	cleanup();
	mock.restore();
	overwriteGetLocale(() => "en");
});

describe("quick-connect pairing panel", () => {
	test("the QR is named for screen readers", () => {
		const view = renderPanel({ pairCode: CODE, pairExpiresAt: Date.now() + 60_000, isExpired: false, error: null });

		expect(view.getByRole("img", { name: m.auth_quick_connect_scan_qr_code() })).toBeTruthy();
	});

	test("the placeholder is hidden from screen readers while no code is issued", () => {
		const view = renderPanel({ pairCode: "", pairExpiresAt: 0, isExpired: false, error: null });

		expect(view.getByText(m.auth_pair_code_placeholder()).getAttribute("aria-hidden")).toBe("true");
	});

	test("an issued code is not hidden from screen readers", () => {
		const view = renderPanel({ pairCode: CODE, pairExpiresAt: Date.now() + 60_000, isExpired: false, error: null });

		expect(view.getByText(CODE).getAttribute("aria-hidden")).toBeNull();
	});

	test("the status region holds only the status badge, and the countdown stays outside it", () => {
		const view = renderPanel({ pairCode: CODE, pairExpiresAt: Date.now() + 60_000, isExpired: false, error: null });

		const status = view.getByRole("status");
		expect(status.textContent).toBe(m.auth_waiting_for_authorization());
		expect(status.contains(view.getByText(m.auth_valid_for_label()))).toBe(false);
	});

	test("an expired code shows the expired badge in the status region, and no countdown", () => {
		const view = renderPanel({ pairCode: CODE, pairExpiresAt: Date.now() - 1, isExpired: true, error: null });

		expect(view.getByRole("status").textContent).toBe(m.auth_code_expired());
		expect(view.queryByText(m.auth_valid_for_label())).toBeNull();
	});

	test("a network failure on a status check shows the Polish text, not the SDK's English message", async () => {
		overwriteGetLocale(() => "pl");
		spyOn(reelvault.auth, "initiateQuickConnect").mockResolvedValue({ code: CODE, secret: "secret-network", expiresIn: 60 });
		spyOn(reelvault.auth, "checkQuickConnect").mockRejectedValue(
			new NetworkError("Network request failed", CHECK_URL, new Error("offline"), "POST"),
		);
		const view = renderPairingScreen();

		// The first status check waits one poll interval (2.5 s) before it runs.
		await view.findByText(m.auth_server_unreachable_desc(), undefined, { timeout: 6000 });
		expect(view.queryByText("Network request failed")).toBeNull();
	}, 10_000);

	test("a thrown value that is not an Error shows the Polish fallback, not the value", async () => {
		overwriteGetLocale(() => "pl");
		spyOn(reelvault.auth, "initiateQuickConnect").mockResolvedValue({ code: CODE, secret: "secret-unknown", expiresIn: 60 });
		spyOn(reelvault.auth, "checkQuickConnect").mockRejectedValue("raw-thrown-value");
		const view = renderPairingScreen();

		await view.findByText(m.user_unknown_error(), undefined, { timeout: 6000 });
		expect(view.queryByText(RAW_THROWN_VALUE)).toBeNull();
	}, 10_000);
});

describe("quick-connect pairing start", () => {
	test("a failed start shows the reason on the panel, and a toast that names the failed start", async () => {
		const errorToast = spyOn(toast, "error").mockImplementation(() => undefined);
		spyOn(reelvault.auth, "initiateQuickConnect").mockRejectedValue(
			new NetworkError("Network request failed", INITIATE_URL, new Error("offline"), "POST"),
		);
		const view = renderPairingScreen();

		await view.findByText(m.auth_server_unreachable_desc());
		await waitFor(() => expect(errorToast).toHaveBeenCalledWith(m.auth_initialization_error(), expect.anything()), {
			timeout: 6000,
		});
	}, 10_000);
});
