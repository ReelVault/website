import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "./register-dom";

/**
 * The approve box refuses a code with a character the server never issues. A login code the approve call refuses
 * waits for the user to confirm the sign-in, and only then is redeemed on this device. Any other refusal keeps the
 * approve error and redeems nothing.
 */

// React reads the browser's event support when it loads, so the DOM is installed before Testing Library and the box.
ensureDom();
registerDomSuite();

const { cleanup, fireEvent, render, waitFor } = await import("@testing-library/react");
const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
const { ReelVaultError } = await import("@reelvault/sdk/client");
const { reelvault } = await import("@/client/client");
const { QuickConnectAuthorizeBox } = await import("@/pages/auth/quick-connect/sections/quick-connect-authorize-box");
const { m } = await import("@/paraglide/messages");

overwriteGetLocale(() => "en");

const AUTHORIZE_URL = "/v1/auth/quick-connect/authorize";
const CODE = "AB2C-9FGH";

function renderBox(onRedeem: (code: string) => Promise<void>, initialCode = CODE) {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			<QuickConnectAuthorizeBox initialCode={initialCode} user={{ name: "Ada" }} onRedeem={onRedeem} />
		</QueryClientProvider>,
	);
}

afterEach(() => {
	cleanup();
	mock.restore();
});

describe("quick-connect approve box refusals", () => {
	test("a login code the approve call refuses is redeemed on this device with the same code, once the user confirms", async () => {
		spyOn(reelvault.auth, "quickConnectAuthorize").mockRejectedValue(
			new ReelVaultError(400, "Bad Request", { code: "quick_connect.code_requires_redeem" }, AUTHORIZE_URL),
		);
		const onRedeem = mock((_code: string) => Promise.resolve());

		const view = renderBox(onRedeem);
		fireEvent.click(view.getByRole("button", { name: m.auth_quick_connect_connect_button() }));

		await view.findByText(m.auth_quick_connect_redeem_confirm({ account: "Ada" }));
		expect(onRedeem).not.toHaveBeenCalled();

		fireEvent.click(view.getByRole("button", { name: m.auth_quick_connect_redeem_confirm_button() }));

		await waitFor(() => expect(onRedeem).toHaveBeenCalledTimes(1));
		expect(onRedeem.mock.calls[0]?.[0]).toBe(CODE);
	});

	test("cancelling the sign-in confirmation redeems nothing", async () => {
		spyOn(reelvault.auth, "quickConnectAuthorize").mockRejectedValue(
			new ReelVaultError(400, "Bad Request", { code: "quick_connect.code_requires_redeem" }, AUTHORIZE_URL),
		);
		const onRedeem = mock((_code: string) => Promise.resolve());

		const view = renderBox(onRedeem);
		fireEvent.click(view.getByRole("button", { name: m.auth_quick_connect_connect_button() }));

		await view.findByText(m.auth_quick_connect_redeem_confirm({ account: "Ada" }));
		fireEvent.click(view.getByRole("button", { name: m.common_cancel() }));

		expect(view.queryByText(m.auth_quick_connect_redeem_confirm({ account: "Ada" }))).toBeNull();
		expect(onRedeem).not.toHaveBeenCalled();
	});

	test("any other refusal keeps the approve error and redeems nothing", async () => {
		const authorize = spyOn(reelvault.auth, "quickConnectAuthorize").mockRejectedValue(
			new ReelVaultError(500, "Internal Server Error", {}, AUTHORIZE_URL),
		);
		const onRedeem = mock((_code: string) => Promise.resolve());

		const view = renderBox(onRedeem);
		fireEvent.click(view.getByRole("button", { name: m.auth_quick_connect_connect_button() }));

		await waitFor(() => expect(authorize).toHaveBeenCalledTimes(1));
		await new Promise<void>((resolve) => {
			setTimeout(resolve, 20);
		});
		expect(onRedeem).not.toHaveBeenCalled();
		expect(view.queryByText(m.auth_quick_connect_redeem_confirm({ account: "Ada" }))).toBeNull();
	});

	test("a code with a character the server never issues cannot be connected", () => {
		const authorize = spyOn(reelvault.auth, "quickConnectAuthorize").mockResolvedValue({ success: true });
		const view = renderBox(
			mock((_code: string) => Promise.resolve()),
			"AB1C-2D9Z",
		);

		const connect = view.getByRole("button", { name: m.auth_quick_connect_connect_button() }) as HTMLButtonElement;
		expect(connect.disabled).toBe(true);
		expect(authorize).not.toHaveBeenCalled();
	});

	test("typing 0, 1, I or O into the code field drops the character", () => {
		const view = renderBox(
			mock((_code: string) => Promise.resolve()),
			"",
		);
		const input = view.getByPlaceholderText(m.auth_quick_connect_code_placeholder()) as HTMLInputElement;

		fireEvent.change(input, { target: { value: "ab0c1i2o9" } });

		expect(input.value).toBe("ABC2-9");
	});
});
