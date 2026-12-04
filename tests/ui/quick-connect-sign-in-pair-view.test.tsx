import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "./register-dom";

/**
 * The sign-in page's pairing screen: a failed status check offers Try again, which checks the same code at once,
 * and its QR carries the `#code=` link that the quick-connect page builds for the same code.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the view.
ensureDom();
registerDomSuite();

// The QR library draws modules that a test cannot read. The stand-in renders the link it encodes, and the role and label
// it is given. The library is mocked, not the QR component, so the component's own wiring stays under test.
function QRCodeStandIn({ value, role, "aria-label": label }: { value: string; role?: string; "aria-label"?: string }) {
	return (
		<svg data-testid="qr-value" role={role} aria-label={label}>
			<title>{value}</title>
		</svg>
	);
}

await mock.module("qrcode.react", () => ({ QRCodeSVG: QRCodeStandIn }));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { ReelVaultError } = await import("@reelvault/sdk/client");
const { reelvault } = await import("@/client/client");
const { QuickConnectPairView } = await import("@/pages/auth/login/components/quick-connect-pair-view");

overwriteGetLocale(() => "en");

const CHECK_URL = "/v1/auth/quick-connect/check";
const WAITING_TEXT = "Waiting for authorization…";
const RATE_LIMITED_TEXT = "Too many requests. Please try again later.";

function renderView() {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			<QuickConnectPairView onAuthenticated={() => undefined} onSwitchToRedeem={() => undefined} />
		</QueryClientProvider>,
	);
}

afterEach(() => {
	cleanup();
	mock.restore();
});

describe("sign-in pairing screen", () => {
	test("a failed status check offers Try again, and Try again checks the same code at once", async () => {
		spyOn(reelvault.auth, "quickConnectInitiate").mockResolvedValue({ code: "AB2C-9FGH", secret: "secret-retry", expiresIn: 60 });
		const check = spyOn(reelvault.auth, "quickConnectCheck")
			.mockRejectedValueOnce(new ReelVaultError(429, "Too Many Requests", {}, CHECK_URL))
			.mockResolvedValue({ authenticated: false });
		const view = renderView();

		// The first status check waits one poll interval (2.5 s) before it runs.
		await view.findByText(RATE_LIMITED_TEXT, undefined, { timeout: 6000 });
		expect(check.mock.calls.length).toBe(1);

		fireEvent.click(view.getByRole("button", { name: "Try again" }));
		expect(check.mock.calls.length).toBe(2);
		await view.findByText(WAITING_TEXT);
	}, 10_000);

	test("the QR carries the #code= link for the pairing code", async () => {
		spyOn(reelvault.auth, "quickConnectInitiate").mockResolvedValue({ code: "AB2C-9FGH", secret: "secret-qr", expiresIn: 60 });
		spyOn(reelvault.auth, "quickConnectCheck").mockResolvedValue({ authenticated: false });
		const view = renderView();

		await view.findByText("AB2C-9FGH");
		expect(view.getByTestId("qr-value").textContent).toBe(`${window.location.origin}/quick-connect#code=AB2C-9FGH`);
	});
});
