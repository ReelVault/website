import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";

import { overwriteGetLocale } from "@/paraglide/runtime";
import { ensureDom, registerDomSuite } from "@/test-utils/register-dom";

/**
 * The authorize box reads who started a code first and waits for an explicit confirmation before it authorizes the
 * device. A code the server does not know (404) gets the invalid code message and authorizes nothing.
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
const { toast } = await import("@/utils/toast-facade");

overwriteGetLocale(() => "en");

const CHROME_ON_WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const AUTHORIZE_URL = "/v1/auth/quick-connect/authorize";
const CODE = "AB2C-9FGH";
const REQUEST_URL = "/v1/auth/quick-connect/request";
const CONFIRM_LABEL = m.auth_quick_connect_confirm_button();
const CONNECT_LABEL = m.auth_quick_connect_connect_button();

function renderBox(onRedeem: (code: string) => Promise<void> = () => Promise.resolve(), initialCode = CODE) {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			<QuickConnectAuthorizeBox initialCode={initialCode} user={{ name: "Ada" }} onRedeem={onRedeem} />
		</QueryClientProvider>,
	);
}

/** Types a complete code and submits the form, as the user does. */
function submitCode(view: ReturnType<typeof renderBox>, code: string) {
	const input = view.container.querySelector<HTMLInputElement>("#authorize-device-code");
	if (input === null) throw new Error("the code field is not rendered");

	fireEvent.change(input, { target: { value: code } });
	const form = view.container.querySelector("form");
	if (form === null) throw new Error("the code form is not rendered");

	fireEvent.submit(form);
}

function requestResponse() {
	return {
		code: "AB2C-9FGH",
		initiator: {
			userAgent: CHROME_ON_WINDOWS,
			address: "192.168.1.20",
			initiatedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
		},
	};
}

afterEach(() => {
	cleanup();
	mock.restore();
});

describe("quick-connect authorize confirmation", () => {
	test("the code is described first, and nothing is authorized until the user confirms", async () => {
		const request = spyOn(reelvault.auth, "getQuickConnectRequest").mockResolvedValue(requestResponse());
		const authorize = spyOn(reelvault.auth, "authorizeQuickConnect").mockResolvedValue({ success: true });
		const view = renderBox();

		submitCode(view, "AB2C9FGH");

		await view.findByText(CONFIRM_LABEL);
		expect(request).toHaveBeenCalledWith("AB2C-9FGH");
		expect(authorize).not.toHaveBeenCalled();

		// The device is shown in short form, with the full user agent kept in the title.
		const device = view.getByText("Chrome · Windows");
		expect(device.getAttribute("title")).toBe(CHROME_ON_WINDOWS);
		expect(view.getByText("192.168.1.20")).toBeTruthy();
		expect(view.getByText(m.auth_quick_connect_request_started())).toBeTruthy();
		expect(view.queryByRole("textbox")).toBeNull();
	});

	test("confirming authorizes the code that was described", async () => {
		spyOn(reelvault.auth, "getQuickConnectRequest").mockResolvedValue(requestResponse());
		const authorize = spyOn(reelvault.auth, "authorizeQuickConnect").mockResolvedValue({ success: true });
		const success = spyOn(toast, "success").mockImplementation(() => undefined);
		const view = renderBox();

		submitCode(view, "AB2C9FGH");
		fireEvent.click(await view.findByRole("button", { name: CONFIRM_LABEL }));

		await waitFor(() => expect(authorize).toHaveBeenCalledWith("AB2C-9FGH"));
		await view.findByText(m.auth_device_linked());
		expect(success).toHaveBeenCalled();
	});

	test("cancelling returns to the code entry without authorizing", async () => {
		spyOn(reelvault.auth, "getQuickConnectRequest").mockResolvedValue(requestResponse());
		const authorize = spyOn(reelvault.auth, "authorizeQuickConnect").mockResolvedValue({ success: true });
		const view = renderBox();

		submitCode(view, "AB2C9FGH");
		fireEvent.click(await view.findByRole("button", { name: m.common_cancel() }));

		await view.findByRole("button", { name: CONNECT_LABEL });
		expect(authorize).not.toHaveBeenCalled();
	});

	test("the confirmation explains that this device's session trust carries to the TV", async () => {
		spyOn(reelvault.auth, "getQuickConnectRequest").mockResolvedValue(requestResponse());
		const view = renderBox();

		// Only the confirmation step explains the trust transfer; the code entry does not.
		expect(view.queryByText(m.auth_quick_connect_trust_transfer_note())).toBeNull();

		submitCode(view, "AB2C9FGH");

		await view.findByText(CONFIRM_LABEL);
		expect(view.getByText(m.auth_quick_connect_trust_transfer_note())).toBeTruthy();
	});

	test("a code the server does not know shows the invalid code message and authorizes nothing", async () => {
		spyOn(reelvault.auth, "getQuickConnectRequest").mockRejectedValue(
			new ReelVaultError(404, "Not Found", { code: "quick_connect.code_invalid" }, REQUEST_URL),
		);
		const authorize = spyOn(reelvault.auth, "authorizeQuickConnect").mockResolvedValue({ success: true });
		const error = spyOn(toast, "error").mockImplementation(() => undefined);
		const view = renderBox();

		submitCode(view, "AB2C9FGH");

		await waitFor(() => expect(error).toHaveBeenCalledTimes(1));
		expect(error.mock.calls[0]?.[0]).toBe(m.auth_invalid_code());
		expect(view.queryByText(CONFIRM_LABEL)).toBeNull();
		expect(authorize).not.toHaveBeenCalled();
	});
});

/**
 * The approve box refuses a code with a character the server never issues. The code is described first; a login code
 * the server refuses at that step waits for the user to confirm the sign-in, and only then is redeemed on this device.
 * Any other refusal, including one from the approval itself, keeps the approve error and redeems nothing.
 */

describe("quick-connect-code-switch", () => {
	describe("quick-connect approve box refusals", () => {
		test("a login code the server refuses at the lookup is redeemed on this device with the same code, once the user confirms", async () => {
			const authorize = spyOn(reelvault.auth, "authorizeQuickConnect").mockResolvedValue({ success: true });
			spyOn(reelvault.auth, "getQuickConnectRequest").mockRejectedValue(
				new ReelVaultError(400, "Bad Request", { code: "quick_connect.code_requires_redeem" }, REQUEST_URL),
			);
			const onRedeem = mock((_code: string) => Promise.resolve());

			const view = renderBox(onRedeem);
			fireEvent.click(view.getByRole("button", { name: m.auth_quick_connect_connect_button() }));

			await view.findByText(m.auth_quick_connect_redeem_confirm({ account: "Ada" }));
			expect(onRedeem).not.toHaveBeenCalled();

			fireEvent.click(view.getByRole("button", { name: m.auth_quick_connect_redeem_confirm_button() }));

			await waitFor(() => expect(onRedeem).toHaveBeenCalledTimes(1));
			expect(onRedeem.mock.calls[0]?.[0]).toBe(CODE);
			expect(authorize).not.toHaveBeenCalled();
		});

		test("a login code the approval itself refuses is redeemed only after the user confirms the sign-in", async () => {
			spyOn(reelvault.auth, "getQuickConnectRequest").mockResolvedValue({
				code: CODE,
				initiator: { userAgent: null, address: null, initiatedAt: new Date().toISOString() },
			});
			spyOn(reelvault.auth, "authorizeQuickConnect").mockRejectedValue(
				new ReelVaultError(400, "Bad Request", { code: "quick_connect.code_requires_redeem" }, AUTHORIZE_URL),
			);
			const onRedeem = mock((_code: string) => Promise.resolve());

			const view = renderBox(onRedeem);
			fireEvent.click(view.getByRole("button", { name: m.auth_quick_connect_connect_button() }));
			fireEvent.click(await view.findByRole("button", { name: m.auth_quick_connect_confirm_button() }));

			await view.findByText(m.auth_quick_connect_redeem_confirm({ account: "Ada" }));
			expect(onRedeem).not.toHaveBeenCalled();
		});

		test("cancelling the sign-in confirmation redeems nothing", async () => {
			spyOn(reelvault.auth, "getQuickConnectRequest").mockRejectedValue(
				new ReelVaultError(400, "Bad Request", { code: "quick_connect.code_requires_redeem" }, REQUEST_URL),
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
			spyOn(reelvault.auth, "getQuickConnectRequest").mockResolvedValue({
				code: CODE,
				initiator: { userAgent: null, address: null, initiatedAt: new Date().toISOString() },
			});
			const authorize = spyOn(reelvault.auth, "authorizeQuickConnect").mockRejectedValue(
				new ReelVaultError(500, "Internal Server Error", {}, AUTHORIZE_URL),
			);
			const onRedeem = mock((_code: string) => Promise.resolve());

			const view = renderBox(onRedeem);
			fireEvent.click(view.getByRole("button", { name: m.auth_quick_connect_connect_button() }));
			fireEvent.click(await view.findByRole("button", { name: m.auth_quick_connect_confirm_button() }));

			await waitFor(() => expect(authorize).toHaveBeenCalledTimes(1));
			await new Promise<void>((resolve) => {
				setTimeout(resolve, 20);
			});
			expect(onRedeem).not.toHaveBeenCalled();
			expect(view.queryByText(m.auth_quick_connect_redeem_confirm({ account: "Ada" }))).toBeNull();
		});

		test("a code with a character the server never issues cannot be connected", () => {
			const authorize = spyOn(reelvault.auth, "authorizeQuickConnect").mockResolvedValue({ success: true });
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
});
