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

// A rendered QR is a grid of modules that a test cannot read back. The encoder is wrapped instead: the value it is
// asked to encode is recorded, the real encoder still draws it, so the QR component's own wiring stays under test.
const encodedValues: string[] = [];
const uqrModule = await import("uqr");
// Captured before the mock: the mocked namespace resolves `encode` to the wrapper below, so calling it through the
// namespace would recurse into itself without bound.
const realEncode = uqrModule.encode;
await mock.module("uqr", () => ({
	...uqrModule,
	encode: (value: string, options?: Parameters<typeof uqrModule.encode>[1]) => {
		encodedValues.push(value);
		return realEncode(value, options);
	},
}));

const { cleanup, fireEvent, render } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { ReelVaultError } = await import("@reelvault/sdk/client");
const { reelvault } = await import("@/client/client");
const { QuickConnectPairView } = await import("@/pages/auth/login/components/quick-connect-pair-view");

overwriteGetLocale(() => "en");

const CHECK_URL = "/v1/auth/quick-connect/check";
const WAITING_TEXT = "Waiting for authorization…";
const RATE_LIMITED_TEXT = "Too many requests. Try again later.";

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
		expect(encodedValues.at(-1)).toBe(`${window.location.origin}/quick-connect#code=AB2C-9FGH`);
	});
});
